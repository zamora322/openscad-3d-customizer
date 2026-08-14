import os
import re
from typing import Dict, Any, List, Protocol
from fastapi import FastAPI, Depends, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ==========================================
# 1. DOMINIO / CAPA DE REPOSITORIO (SOLID)
# ==========================================

class ScadRepositoryInterface(Protocol):
    def list_files(self) -> List[str]:
        """Lista los archivos .scad en el directorio de trabajo."""
        ...

    def read_config(self, filename: str) -> Dict[str, Any]:
        """Lee el bloque CONFIG de un archivo .scad y devuelve un diccionario."""
        ...

    def write_config(self, filename: str, config: Dict[str, Any]) -> None:
        """Escribe un diccionario en el bloque CONFIG de un archivo .scad."""
        ...

    def export_stl(self, filename: str, stl_filename: str) -> str:
        """Exporta un archivo .scad a .stl en el directorio de trabajo."""
        ...


class FileSystemScadRepository:
    def __init__(self, workspace_path: str = "/Users/zamora322/Documentos/fonts"):
        self.workspace_path = workspace_path

    def _get_safe_path(self, filename: str) -> str:
        # Prevenir ataques de path traversal
        clean_filename = os.path.basename(filename)
        if not clean_filename.endswith(".scad"):
            raise HTTPException(status_code=400, detail="El archivo debe tener extensión .scad")
        return os.path.join(self.workspace_path, clean_filename)

    def list_files(self) -> List[str]:
        try:
            return [f for f in os.listdir(self.workspace_path) if f.endswith(".scad")]
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error al listar archivos: {e}")

    def read_config(self, filename: str) -> Dict[str, Any]:
        file_path = self._get_safe_path(filename)
        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail=f"Archivo {filename} no encontrado")

        config = {}
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()

            # Expresiones regulares para capturar las asignaciones de variables
            # Buscaremos las variables más comunes dentro de CONFIG
            # Ej: Name = "ZAMORA"; o $fn=100; o F_s = 16; o activate_alternate = true;
            pattern = re.compile(
                r'^\s*([\$\w]+)\s*=\s*(.*?)\s*;\s*(?://.*)?$', re.MULTILINE
            )
            matches = pattern.findall(content)

            for var_name, var_value in matches:
                # Intentar parsear el valor a tipos nativos de Python
                var_value = var_value.strip()
                # Booleanos
                if var_value.lower() == "true":
                    config[var_name] = True
                elif var_value.lower() == "false":
                    config[var_name] = False
                # Cadenas entre comillas
                elif (var_value.startswith('"') and var_value.endswith('"')) or \
                     (var_value.startswith("'") and var_value.endswith("'")):
                    config[var_name] = var_value[1:-1]
                # Números (float o int)
                else:
                    try:
                        if "." in var_value:
                            config[var_name] = float(var_value)
                        else:
                            config[var_name] = int(var_value)
                    except ValueError:
                        # Si no se puede parsear, guardar como string crudo
                        config[var_name] = var_value
            
            return config

        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error al leer la configuración: {e}")

    def write_config(self, filename: str, config: Dict[str, Any]) -> None:
        file_path = self._get_safe_path(filename)
        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail=f"Archivo {filename} no encontrado")

        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()

            # Reemplazar línea por línea los valores de las variables
            for var_name, value in config.items():
                # Formatear el valor para OpenSCAD
                if isinstance(value, bool):
                    scad_value = "true" if value else "false"
                elif isinstance(value, str):
                    scad_value = f'"{value}"'
                else:
                    scad_value = str(value)

                # Patrón para encontrar la variable y reemplazar solo su valor
                # Captura: Name = "ZAMORA"; y preserva comentarios
                pattern = re.compile(
                    rf'^(\s*{re.escape(var_name)}\s*=\s*)(.*?)(;\s*(?://.*)?)$',
                    re.MULTILINE
                )
                if pattern.search(content):
                    content = pattern.sub(rf'\g<1>{scad_value}\g<3>', content)
                else:
                    # Si no existe en el archivo pero está en la configuración, la añadimos antes del MODEL
                    # Por simplicidad, asumimos que siempre existen las variables base.
                    pass

            with open(file_path, "w", encoding="utf-8") as f:
                f.write(content)

        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error al escribir la configuración: {e}")

    def export_stl(self, filename: str, stl_filename: str) -> str:
        import subprocess
        
        scad_path = self._get_safe_path(filename)
        if not os.path.exists(scad_path):
            raise HTTPException(status_code=404, detail=f"Archivo {filename} no encontrado")
            
        clean_stl_filename = os.path.basename(stl_filename)
        if not clean_stl_filename.endswith(".stl"):
            clean_stl_filename += ".stl"
            
        # Crear la carpeta de exportaciones si no existe
        exports_dir = os.path.join(self.workspace_path, "exports")
        os.makedirs(exports_dir, exist_ok=True)
            
        stl_path = os.path.join(exports_dir, clean_stl_filename)
        
        try:
            # Comando de OpenSCAD para exportar a STL
            cmd = ["openscad", "-o", stl_path, scad_path]
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
            
            if result.returncode != 0:
                raise HTTPException(
                    status_code=500, 
                    detail=f"Error en OpenSCAD: {result.stderr or result.stdout}"
                )
                
            return f"exports/{clean_stl_filename}"
            
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="La exportación a STL superó el límite de tiempo.")
        except Exception as e:
            if isinstance(e, HTTPException):
                raise e
            raise HTTPException(status_code=500, detail=f"Error al exportar a STL: {e}")


# ==========================================
# 2. CAPA DE SERVICIO / LÓGICA DE NEGOCIO (SRP)
# ==========================================

class ScadConfigService:
    def __init__(self, repository: ScadRepositoryInterface):
        self.repository = repository

    def get_workspace_files(self) -> List[str]:
        return self.repository.list_files()

    def get_file_config(self, filename: str) -> Dict[str, Any]:
        return self.repository.read_config(filename)

    def update_file_config(self, filename: str, config: Dict[str, Any]) -> Dict[str, Any]:
        # Lista de variables configurables permitidas (Customizer)
        ALLOWED_VARS = {
            "Name", "Font", "F_s", "Text_height", "Border_size", "Base_h",
            "Pencil_diameter", "Clearance", "Base_color", "Text_color",
            "activate_alternate", "spacing", "height_odd", "height_even"
        } | {f"pos_{i}" for i in range(1, 13)}

        # Filtrar config para escribir solo lo permitido
        filtered_config = {k: v for k, v in config.items() if k in ALLOWED_VARS}

        # Validaciones de lógica de negocio (SRP)
        if "Name" in filtered_config:
            filtered_config["Name"] = filtered_config["Name"].upper()  # Forzar mayúsculas como en el ejemplo
            if len(filtered_config["Name"]) > 12:
                filtered_config["Name"] = filtered_config["Name"][:12]

        self.repository.write_config(filename, filtered_config)
        return self.repository.read_config(filename)

    def export_file_to_stl(self, filename: str, stl_filename: str) -> str:
        return self.repository.export_stl(filename, stl_filename)


# ==========================================
# 3. FASTAPI DEPLOYMENT (DIP)
# ==========================================

app = FastAPI(title="OpenSCAD Customizer API")

# Habilitar CORS para desarrollo local y peticiones cruzadas
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Inyección de dependencias
def get_repository() -> ScadRepositoryInterface:
    return FileSystemScadRepository()

def get_service(repo: ScadRepositoryInterface = Depends(get_repository)) -> ScadConfigService:
    return ScadConfigService(repo)


# Schemas Pydantic
class ConfigUpdateRequest(BaseModel):
    config: Dict[str, Any] = Field(..., description="Diccionario de variables CONFIG y sus valores")

class ExportStlRequest(BaseModel):
    stl_filename: str = Field(..., description="Nombre del archivo STL de salida")


# Endpoints API
@app.get("/api/files", response_model=List[str])
def list_scad_files(service: ScadConfigService = Depends(get_service)):
    return service.get_workspace_files()

@app.get("/api/config/{filename}")
def get_config(filename: str, service: ScadConfigService = Depends(get_service)):
    return service.get_file_config(filename)

@app.post("/api/config/{filename}")
def update_config(filename: str, payload: ConfigUpdateRequest, service: ScadConfigService = Depends(get_service)):
    return service.update_file_config(filename, payload.config)

@app.post("/api/export/{filename}")
def export_stl(filename: str, payload: ExportStlRequest, service: ScadConfigService = Depends(get_service)):
    created_file = service.export_file_to_stl(filename, payload.stl_filename)
    return {"message": "Exportación completada con éxito", "file": created_file}


# Servir archivos de fuentes (.ttf) para que el frontend los pueda leer
app.mount("/fonts", StaticFiles(directory="/Users/zamora322/Documentos/fonts"), name="fonts")

# Servir el frontend estático
app.mount("/", StaticFiles(directory="/Users/zamora322/Documentos/fonts/public", html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    # Correr servidor en localhost:8000
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)

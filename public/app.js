// CONFIGURACIÓN DE FUENTES A ARCHIVOS LOCALES
const FONT_MAP = {
    "Bagel fat one": "BagelFatOne.ttf",
    "Bagel Fat One": "BagelFatOne.ttf",
    "Archivo Black": "ArchivoBlack.ttf",
    "Bangers": "Bangers.ttf",
    "Bungee": "Bungee.ttf",
    "Changa One": "ChangaOne.ttf",
    "Bebas Neue": "BebasNeue.ttf",
    "Poppins Black": "PoppinsBlack.ttf",
    "Poppins:900": "PoppinsBlack.ttf",
    "Chewy": "Chewy.ttf",
    "Agbalumo": "Agbalumo.ttf",
    "Angkor": "Angkor.ttf",
    "Acme": "Acme.ttf",
    "Amaranth": "Amaranth.ttf",
    "Bayon": "Bayon.ttf",
    "Badeen Display": "BadeenDisplay.ttf",
    "Arbutus": "Arbutus.ttf",
    "Anton SC": "AntonSC.ttf",
    "ADLaM Display": "ADLaMDisplay.ttf",
    "Alfa Slab One": "AlfaSlabOne.ttf",
    "Anton": "Anton.ttf",
    "Bakbak One": "BakbakOne.ttf",
    "Aoboshi One": "AoboshiOne.ttf"
};

// PALETA DE COLORES PARA MATERIALES THREE.JS (Coincide con OpenSCAD)
const COLOR_MAP = {
    "Orange": 0xffa500,
    "Red": 0xff0000,
    "Green": 0x008000,
    "Blue": 0x0000ff,
    "Yellow": 0xffff00,
    "Purple": 0x800080,
    "Pink": 0xffc0cb,
    "White": 0xffffff,
    "Black": 0x111111,
    "Gray": 0x808080,
    "Turquoise": 0x40e0d0
};

// ESTADO GLOBAL DE LA APLICACIÓN
let state = {
    currentFile: "",
    config: {},
    font: null, // Objeto de opentype.js cargado
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    modelGroup: null, // Grupo que contiene el modelo 3D dinámico
    loadingFont: false
};

// ==========================================
// 1. INICIALIZACIÓN DE LA ESCENA 3D (THREE.JS)
// ==========================================
function init3D() {
    const container = document.getElementById("canvas-3d-wrapper");
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Crear Escena
    state.scene = new THREE.Scene();
    state.scene.background = new THREE.Color(0x05070a);

    // Grid de fondo e iluminación ambiental
    const grid = new THREE.GridHelper(200, 50, 0x1e293b, 0x0f172a);
    grid.position.y = -0.1;
    state.scene.add(grid);

    // Iluminación
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    state.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight1.position.set(50, 100, 50);
    dirLight1.castShadow = true;
    state.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight2.position.set(-50, 50, -50);
    state.scene.add(dirLight2);

    // Cámara
    state.camera = new THREE.PerspectiveCamera(45, width / height, 1, 1000);
    resetCamera();

    // Renderizador
    state.renderer = new THREE.WebGLRenderer({ antialias: true });
    state.renderer.setSize(width, height);
    state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    state.renderer.shadowMap.enabled = true;
    container.appendChild(state.renderer.domElement);

    // Controles de Órbita
    state.controls = new THREE.OrbitControls(state.camera, state.renderer.domElement);
    state.controls.enableDamping = true;
    state.controls.dampingFactor = 0.05;
    state.controls.maxPolarAngle = Math.PI / 2 + 0.1; // Limitar debajo del suelo

    // Grupo de Modelado
    state.modelGroup = new THREE.Group();
    state.scene.add(state.modelGroup);

    // Evento Resize
    window.addEventListener("resize", onWindowResize);

    // Iniciar bucle de render
    animate();
}

function resetCamera() {
    if (state.camera) {
        state.camera.position.set(40, 60, 120);
        if (state.controls) {
            state.controls.target.set(30, 5, 0);
            state.controls.update();
        }
    }
}

function animate() {
    requestAnimationFrame(animate);
    if (state.controls) state.controls.update();
    if (state.renderer && state.scene && state.camera) {
        state.renderer.render(state.scene, state.camera);
    }
}

function onWindowResize() {
    const container = document.getElementById("canvas-3d-wrapper");
    if (!container || !state.camera || !state.renderer) return;
    
    const width = container.clientWidth;
    const height = container.clientHeight;
    
    state.camera.aspect = width / height;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(width, height);
}

// ==========================================
// 2. PARSEO DE FUENTES CON OPENTYPE.JS Y MODELADO 3D
// ==========================================

// Función para convertir ruta de opentype.js a THREE.Shape
function opentypePathToShapes(otPath) {
    const shapePath = new THREE.ShapePath();
    
    for (const cmd of otPath.commands) {
        switch (cmd.type) {
            case 'M':
                shapePath.moveTo(cmd.x, cmd.y);
                break;
            case 'L':
                shapePath.lineTo(cmd.x, cmd.y);
                break;
            case 'Q':
                shapePath.quadraticCurveTo(cmd.x1, cmd.y1, cmd.x, cmd.y);
                break;
            case 'C':
                shapePath.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
                break;
            case 'Z':
                // Cerrar trayectoria
                break;
        }
    }
    return shapePath.toShapes(true);
}

// Carga asíncrona de fuente TTF
function loadFont(fontName, callback) {
    const fileName = FONT_MAP[fontName] || "BagelFatOne.ttf";
    const fontUrl = `/fonts/${fileName}`;
    
    state.loadingFont = true;
    
    opentype.load(fontUrl, function(err, font) {
        state.loadingFont = false;
        if (err) {
            console.error("No se pudo cargar la fuente: " + fontUrl, err);
            // Fallback
            return;
        }
        state.font = font;
        if (callback) callback();
    });
}

// Construye el modelo 3D según el estado de la configuración
function rebuild3DModel() {
    if (!state.font || !state.modelGroup) return;

    // Limpiar mallas anteriores
    while (state.modelGroup.children.length > 0) {
        state.modelGroup.clear();
    }

    const config = state.config;
    const name = (config.Name || "ZAMORA").toUpperCase();
    const fontSize = config.F_s || 16;
    const baseH = config.Base_h || 15;
    const textH = config.Text_height || 3;
    const borderSize = config.Border_size || 3;
    const pencilD = config.Pencil_diameter || 7.3;
    const clearance = config.Clearance || 0.6;
    const spacing = config.spacing || 0.75;
    const activateAlt = config.activate_alternate;
    
    const baseColorHex = COLOR_MAP[config.Base_color] || 0xffa500;
    const textColorHex = COLOR_MAP[config.Text_color] || 0xffa500;

    const baseMaterial = new THREE.MeshStandardMaterial({ 
        color: baseColorHex, 
        roughness: 0.2, 
        metalness: 0.1,
        side: THREE.DoubleSide
    });
    
    const textMaterial = new THREE.MeshStandardMaterial({ 
        color: textColorHex, 
        roughness: 0.2, 
        metalness: 0.1 
    });

    const cylinderRadius = (pencilD + clearance) / 2;

    // ALGORITMO DE DISTRIBUCIÓN DE LETRAS (Imita a OpenSCAD)
    let posAdjusts = [
        config.pos_1 || 0, config.pos_2 || 0, config.pos_3 || 0, config.pos_4 || 0,
        config.pos_5 || 0, config.pos_6 || 0, config.pos_7 || 0, config.pos_8 || 0,
        config.pos_9 || 0, config.pos_10 || 0, config.pos_11 || 0, config.pos_12 || 0
    ];

    // Calcular posición X acumulada para cada letra
    function getAdjust(pos) {
        return posAdjusts[pos] || 0;
    }

    function getTotAdjust(pos) {
        let sum = 0;
        for (let i = 0; i <= pos; i++) {
            sum += getAdjust(i);
        }
        return sum;
    }

    if (activateAlt) {
        // MODO ALTERNADO: Letras separadas con alturas diferentes
        let totalWidth = 0;

        for (let i = 0; i < name.length; i++) {
            const letter = name[i];
            const letterHeight = (i % 2 === 0) ? config.height_odd || 17 : config.height_even || 15;
            const posX = i * (fontSize * spacing) + getTotAdjust(i);
            
            // Obtener forma 2D de la letra
            const otPath = state.font.getPath(letter, 0, 0, fontSize);
            const shapes = opentypePathToShapes(otPath);
            
            if (shapes.length > 0) {
                // Crear extrusión
                const extrudeSettings = {
                    steps: 1,
                    depth: letterHeight,
                    bevelEnabled: true,
                    bevelThickness: 0.4,
                    bevelSize: 0.2,
                    bevelSegments: 3
                };
                
                const geom = new THREE.ExtrudeGeometry(shapes, extrudeSettings);
                // Rotar 180 en X para enderezar sin romper el winding order de los huecos
                geom.rotateX(Math.PI);
                
                // Centrar geométricamente en Y
                geom.computeBoundingBox();
                const centerOffset = -0.5 * (geom.boundingBox.max.y + geom.boundingBox.min.y);
                
                const mesh = new THREE.Mesh(geom, baseMaterial);
                // Dado que la geometría rotada en X se proyecta hacia Z negativo (de 0 a -letterHeight),
                // la trasladamos en Z a letterHeight para que quede de 0 a letterHeight en la escena.
                mesh.position.set(posX, centerOffset, letterHeight);
                state.modelGroup.add(mesh);
                totalWidth = posX;
            }
        }

        // Ajustar el grupo para centrarlo en la escena
        state.modelGroup.position.set(-totalWidth / 2, 0, -baseH / 2);

    } else {
        // MODO ESTÁNDAR: Texto centrado en una placa base unificada
        // 1. Crear el texto
        const otPath = state.font.getPath(name, 0, 0, fontSize);
        const shapes = opentypePathToShapes(otPath);

        if (shapes.length > 0) {
            // Extrusión del Texto
            const textGeom = new THREE.ExtrudeGeometry(shapes, {
                steps: 1,
                depth: textH,
                bevelEnabled: true,
                bevelThickness: 0.3,
                bevelSize: 0.1,
                bevelSegments: 3
            });
            textGeom.rotateX(Math.PI); // Rotar 180 en X
            textGeom.computeBoundingBox();
            
            const tWidth = textGeom.boundingBox.max.x - textGeom.boundingBox.min.x;
            const tHeight = textGeom.boundingBox.max.y - textGeom.boundingBox.min.y;
            
            const textMesh = new THREE.Mesh(textGeom, textMaterial);
            // Centrar
            const textOffsetX = -tWidth / 2;
            const textOffsetY = -tHeight / 2 - textGeom.boundingBox.min.y;
            // Trasladar a baseH + textH para compensar la extrusión en Z negativo tras rotar
            textMesh.position.set(textOffsetX, textOffsetY, baseH + textH);
            state.modelGroup.add(textMesh);

            // 2. Crear la Placa Base con Offset (Border_size)
            const baseGeom = new THREE.ExtrudeGeometry(shapes, {
                steps: 1,
                depth: baseH,
                bevelEnabled: true,
                bevelThickness: 0.5,
                bevelSize: borderSize * 0.8, // Simular el offset con el bisel
                bevelSegments: 5
            });
            baseGeom.rotateX(Math.PI); // Rotar 180 en X
            baseGeom.computeBoundingBox();
            
            const baseMesh = new THREE.Mesh(baseGeom, baseMaterial);
            // Trasladar a baseH para compensar la extrusión en Z negativo tras rotar
            baseMesh.position.set(textOffsetX, textOffsetY, baseH);
            state.modelGroup.add(baseMesh);

            // Centrar el grupo completo en la escena
            state.modelGroup.position.set(0, 0, -baseH / 2);
        }
    }

    // 3. AGREGAR CILINDRO DEL LÁPIZ (Visualización interactiva)
    const cylinderLength = 300;
    const penGeom = new THREE.CylinderGeometry(cylinderRadius, cylinderRadius, cylinderLength, 32);
    // Cambiar orientación para que apunte en X (horizontal)
    penGeom.rotateZ(Math.PI / 2);
    
    // Material oscuro translúcido para representar el orificio
    const holeMaterial = new THREE.MeshStandardMaterial({
        color: 0x22252a,
        roughness: 0.5,
        metalness: 0.8,
        transparent: true,
        opacity: 0.85
    });

    const holeMesh = new THREE.Mesh(penGeom, holeMaterial);
    // Posicionar a la mitad de Base_h (z)
    holeMesh.position.set(0, 0, baseH / 2);
    
    // Si estamos en alternado, el centro de coordenadas del grupo es diferente
    if (activateAlt) {
        // En alternado el orificio se alinea con y=0 y z=baseH/2
        // Ajustamos la posición relativa del orificio para que coincida con el cilindro de OpenSCAD
        holeMesh.position.set(0, 0, baseH / 2);
    }
    
    state.modelGroup.add(holeMesh);

    // OPCIONAL: Dibujar un lápiz real para ilustrar la escala
    const pencilLength = 120;
    const pencilColor = 0xb45309; // Color madera/café
    const pencilMaterial = new THREE.MeshStandardMaterial({ color: pencilColor, roughness: 0.6 });
    const pencilWoodGeom = new THREE.CylinderGeometry(cylinderRadius - 0.2, cylinderRadius - 0.2, pencilLength, 6); // Hexagonal
    pencilWoodGeom.rotateZ(Math.PI / 2);
    const pencilMesh = new THREE.Mesh(pencilWoodGeom, pencilMaterial);
    pencilMesh.position.set(80, 0, baseH / 2); // Metido parcialmente
    state.modelGroup.add(pencilMesh);
}

// ==========================================
// 3. INTEGRACIÓN CON EL BACKEND (PETICIONES HTTP)
// ==========================================

// Carga la lista de archivos .scad en el selector
async function loadFileList() {
    try {
        const response = await fetch("/api/files");
        const files = await response.json();
        
        const select = document.getElementById("scad-file-select");
        select.innerHTML = "";
        
        if (files.length === 0) {
            select.innerHTML = `<option value="">No se encontraron archivos .scad</option>`;
            return;
        }

        files.forEach(file => {
            const opt = document.createElement("option");
            opt.value = file;
            opt.textContent = file;
            select.appendChild(opt);
        });

        // Seleccionar por defecto el primero o fernando.scad
        const defaultFile = files.includes("fernando.scad") ? "fernando.scad" : files[0];
        select.value = defaultFile;
        state.currentFile = defaultFile;
        
        // Cargar su configuración
        await loadConfig(defaultFile);

    } catch (err) {
        console.error("Error al cargar lista de archivos:", err);
    }
}

// Carga la configuración del archivo seleccionado
async function loadConfig(filename) {
    try {
        const response = await fetch(`/api/config/${filename}`);
        if (!response.ok) throw new Error("Error en la respuesta de red");
        
        const config = await response.json();
        state.config = config;

        // Actualizar el formulario con los valores actuales
        updateFormValues(config);
        
        // Cargar fuente y reconstruir 3D
        loadFont(config.Font, () => {
            rebuild3DModel();
        });

    } catch (err) {
        console.error(`Error al cargar la configuración de ${filename}:`, err);
    }
}

// Guarda la configuración en el backend
async function saveConfig() {
    const saveBtn = document.getElementById("btn-save");
    saveBtn.disabled = true;
    saveBtn.innerHTML = "<span>⏳</span> Guardando...";

    try {
        const response = await fetch(`/api/config/${state.currentFile}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ config: state.config })
        });
        
        if (!response.ok) throw new Error("Error al guardar");
        
        const updatedConfig = await response.json();
        state.config = updatedConfig;
        
        // Mostrar alerta éxito
        saveBtn.innerHTML = "<span>✓</span> Guardado con éxito!";
        saveBtn.style.backgroundColor = "var(--success)";
        
        setTimeout(() => {
            saveBtn.disabled = false;
            saveBtn.innerHTML = "<span>💾</span> Guardar en OpenSCAD";
            saveBtn.style.backgroundColor = "";
        }, 2000);

    } catch (err) {
        console.error("Error al guardar la configuración:", err);
        saveBtn.innerHTML = "<span>✗</span> Error al guardar";
        saveBtn.style.backgroundColor = "var(--danger)";
        
        setTimeout(() => {
            saveBtn.disabled = false;
            saveBtn.innerHTML = "<span>💾</span> Guardar en OpenSCAD";
            saveBtn.style.backgroundColor = "";
        }, 3000);
    }
}

// Exporta el modelo a un archivo STL usando OpenSCAD en el backend
async function exportStl() {
    const exportBtn = document.getElementById("btn-export");
    const defaultName = state.config.Name ? `${state.config.Name.toLowerCase()}.stl` : "modelo.stl";
    
    const stlName = prompt("Ingresa el nombre del archivo STL de salida:", defaultName);
    if (stlName === null) return; // Cancelado por el usuario
    
    if (!stlName.trim()) {
        alert("El nombre del archivo no puede estar vacío.");
        return;
    }

    exportBtn.disabled = true;
    exportBtn.innerHTML = "<span>⏳</span> Guardando config...";
    
    try {
        // 1. Guardar la configuración primero para asegurar consistencia
        const saveResp = await fetch(`/api/config/${state.currentFile}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ config: state.config })
        });
        if (!saveResp.ok) throw new Error("Error al guardar la configuración previa");

        // 2. Ejecutar exportación STL
        exportBtn.innerHTML = "<span>⚙️</span> Compilando STL...";
        const response = await fetch(`/api/export/${state.currentFile}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stl_filename: stlName.trim() })
        });
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || "Error en la compilación de OpenSCAD");
        }
        
        const data = await response.json();
        
        // Mostrar éxito
        exportBtn.innerHTML = "<span>✓</span> ¡STL Exportado!";
        exportBtn.style.backgroundColor = "var(--success)";
        exportBtn.style.color = "white";
        
        alert(`¡Archivo exportado con éxito!\nGuardado como: /Users/zamora322/Documentos/fonts/${data.file}`);

        setTimeout(() => {
            exportBtn.disabled = false;
            exportBtn.innerHTML = "<span>📦</span> Exportar STL";
            exportBtn.style.backgroundColor = "";
            exportBtn.style.color = "";
        }, 2000);

    } catch (err) {
        console.error("Error al exportar a STL:", err);
        exportBtn.innerHTML = "<span>✗</span> Error";
        exportBtn.style.backgroundColor = "var(--danger)";
        exportBtn.style.color = "white";
        
        alert(`Error al exportar a STL:\n${err.message}`);
        
        setTimeout(() => {
            exportBtn.disabled = false;
            exportBtn.innerHTML = "<span>📦</span> Exportar STL";
            exportBtn.style.backgroundColor = "";
            exportBtn.style.color = "";
        }, 3000);
    }
}

// ==========================================
// 4. MANEJO DEL FORMULARIO Y CONTROL DE EVENTOS
// ==========================================

// Rellena el formulario con los valores del JSON de configuración
function updateFormValues(config) {
    // Inputs básicos
    document.getElementById("var-Name").value = config.Name || "";
    document.getElementById("var-Font").value = config.Font || "Bagel fat one";
    document.getElementById("var-F_s").value = config.F_s || 16;
    document.getElementById("val-F_s").textContent = config.F_s || 16;

    // Geometría
    document.getElementById("var-Base_h").value = config.Base_h || 15;
    document.getElementById("val-Base_h").textContent = config.Base_h || 15;
    
    document.getElementById("var-Text_height").value = config.Text_height || 3;
    document.getElementById("val-Text_height").textContent = config.Text_height || 3;
    
    document.getElementById("var-Border_size").value = config.Border_size || 3;
    document.getElementById("val-Border_size").textContent = config.Border_size || 3;
    
    document.getElementById("var-Pencil_diameter").value = config.Pencil_diameter || 7.3;
    document.getElementById("val-Pencil_diameter").textContent = config.Pencil_diameter || 7.3;
    
    document.getElementById("var-Clearance").value = config.Clearance || 0.6;
    document.getElementById("val-Clearance").textContent = config.Clearance || 0.6;

    // Colores
    document.getElementById("var-Base_color").value = config.Base_color || "Orange";
    document.getElementById("var-Text_color").value = config.Text_color || "Orange";

    // Alternado
    const altCheckbox = document.getElementById("var-activate_alternate");
    altCheckbox.checked = !!config.activate_alternate;
    
    document.getElementById("var-spacing").value = config.spacing || 0.75;
    document.getElementById("val-spacing").textContent = config.spacing || 0.75;
    
    document.getElementById("var-height_odd").value = config.height_odd || 17;
    document.getElementById("val-height_odd").textContent = config.height_odd || 17;
    
    document.getElementById("var-height_even").value = config.height_even || 15;
    document.getElementById("val-height_even").textContent = config.height_even || 15;

    // Visibilidad del panel de alternados
    toggleAlternateSettings(!!config.activate_alternate);

    // Generar sliders dinámicos de letras individuales
    generateIndividualLetterSliders(config.Name || "");
}

// Muestra/oculta los ajustes de letras alternadas con transición fluida
function toggleAlternateSettings(show) {
    const wrapper = document.getElementById("alternate-settings-wrapper");
    if (show) {
        wrapper.className = "visible";
    } else {
        wrapper.className = "hidden";
    }
}

// Genera los sliders dinámicos pos_1, pos_2... pos_N según el largo del nombre
function generateIndividualLetterSliders(name) {
    const container = document.getElementById("individual-letter-positions-container");
    container.innerHTML = "";
    
    const nameUpper = name.toUpperCase();
    const length = Math.min(nameUpper.length, 12);
    
    for (let i = 0; i < length; i++) {
        const letter = nameUpper[i];
        const varNum = i + 1;
        const varName = `pos_${varNum}`;
        const currentVal = state.config[varName] !== undefined ? state.config[varName] : 0;
        
        const field = document.createElement("div");
        field.className = "control-field";
        field.style.marginBottom = "10px";
        field.style.borderBottom = "1px solid rgba(255,255,255,0.03)";
        field.style.paddingBottom = "8px";
        
        field.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <label for="var-${varName}">Letra ${varNum} (${letter})</label>
                <span class="range-val" id="val-${varName}" style="font-size: 11px; opacity: 0.8;">${currentVal}</span>
            </div>
            <div class="range-container">
                <input type="range" id="var-${varName}" name="${varName}" min="-8" max="8" step="0.1" value="${currentVal}">
            </div>
        `;
        
        container.appendChild(field);
        
        // Agregar escucha a este nuevo control
        const slider = field.querySelector(`input[type="range"]`);
        slider.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            document.getElementById(`val-${varName}`).textContent = val;
            state.config[varName] = val;
            rebuild3DModel();
        });
    }
}

// Configurar los escuchas de eventos en el formulario
function setupFormListeners() {
    // Selector de archivo
    document.getElementById("scad-file-select").addEventListener("change", (e) => {
        state.currentFile = e.target.value;
        loadConfig(e.target.value);
    });

    // Configurar secciones colapsables (Group Headers)
    const headers = document.querySelectorAll(".group-header");
    headers.forEach(header => {
        header.addEventListener("click", () => {
            const group = header.closest(".control-group");
            group.classList.toggle("collapsed");
        });
    });

    // Inputs deslizantes globales (actualización interactiva)
    const sliders = [
        "F_s", "Base_h", "Text_height", "Border_size", "Pencil_diameter", 
        "Clearance", "spacing", "height_odd", "height_even"
    ];

    sliders.forEach(id => {
        const input = document.getElementById(`var-${id}`);
        input.addEventListener("input", (e) => {
            let val = parseFloat(e.target.value);
            document.getElementById(`val-${id}`).textContent = val;
            state.config[id] = val;
            rebuild3DModel();
        });
    });

    // Inputs selectores y textos
    document.getElementById("var-Name").addEventListener("input", (e) => {
        const val = e.target.value.toUpperCase();
        state.config["Name"] = val;
        
        // Regenerar sliders individuales de letras
        generateIndividualLetterSliders(val);
        rebuild3DModel();
    });

    document.getElementById("var-Font").addEventListener("change", (e) => {
        const val = e.target.value;
        state.config["Font"] = val;
        
        // Cargar nueva fuente y actualizar
        loadFont(val, () => {
            rebuild3DModel();
        });
    });

    document.getElementById("var-Base_color").addEventListener("change", (e) => {
        state.config["Base_color"] = e.target.value;
        rebuild3DModel();
    });

    document.getElementById("var-Text_color").addEventListener("change", (e) => {
        state.config["Text_color"] = e.target.value;
        rebuild3DModel();
    });

    // Switch de letras alternadas
    const altCheckbox = document.getElementById("var-activate_alternate");
    altCheckbox.addEventListener("change", (e) => {
        const checked = e.target.checked;
        state.config["activate_alternate"] = checked;
        toggleAlternateSettings(checked);
        rebuild3DModel();
    });

    // Botón reiniciar cámara
    document.getElementById("btn-reset-cam").addEventListener("click", resetCamera);

    // Botón guardar
    document.getElementById("btn-save").addEventListener("click", saveConfig);

    // Botón exportar STL
    document.getElementById("btn-export").addEventListener("click", exportStl);
}

// INICIAR LA APP AL CARGAR LA PÁGINA
window.addEventListener("DOMContentLoaded", () => {
    init3D();
    setupFormListeners();
    loadFileList();
});

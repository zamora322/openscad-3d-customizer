# Personalizador OpenSCAD 3D

Este proyecto proporciona una interfaz grafica interactiva local en 3D para visualizar, personalizar y exportar archivos de OpenSCAD (.scad) dedicados a la creacion de llaveros o portalapices personalizados.

La aplicacion permite ajustar nombres, fuentes, espaciados y dimensiones en tiempo real y guardar los cambios directamente en el archivo original, ademas de exportar el modelo a formato STL.

## Requisitos del Sistema

*   Python 3.x
*   OpenSCAD (instalado en el PATH del sistema o mediante gestores como Homebrew)
*   Navegador web moderno compatible con WebGL

## Estructura del Proyecto

*   server.py: Servidor backend en Python con FastAPI. Encargado de parsear y escribir de forma segura las variables configurables del archivo .scad, ejecutar la compilacion a STL en segundo plano y servir los archivos estaticos.
*   public/index.html: Estructura HTML del panel de control de variables y el lienzo de renderizado 3D.
*   public/style.css: Diseño visual del frontend, implementando una estetica moderna de modo oscuro y paneles colapsables.
*   public/app.js: Logica de la aplicacion que integra Three.js para la escena 3D, opentype.js para renderizar los glifos reales de las fuentes locales y llamadas API al backend.
*   ztest.scad: Archivo de OpenSCAD con el diseño parametrizable del portalapices.
*   .gitignore: Configuracion para evitar subir archivos temporales, entornos virtuales y los modelos STL exportados.
*   exports/: Carpeta creada automaticamente donde se almacenan los archivos STL exportados.

## Instalacion y Configuracion

1.  Asegurese de tener un entorno virtual de Python configurado e instalar las dependencias necesarias:

    ```bash
    python3 -m venv .venv
    source .venv/bin/activate
    pip install fastapi uvicorn
    ```

2.  Asegurese de que el ejecutable de OpenSCAD este disponible en su terminal:

    ```bash
    which openscad
    ```

## Instrucciones de Uso

1.  Inicie el servidor local ejecutando el siguiente comando en la carpeta raiz del proyecto:

    ```bash
    source .venv/bin/activate
    python3 server.py
    ```

    El servidor arrancara por defecto en el puerto 8000.

2.  Abra su navegador web y acceda a la direccion:

    http://localhost:8000

3.  Desde la interfaz podra:
    *   Seleccionar el archivo .scad de trabajo activo en la esquina superior derecha.
    *   Modificar parametros como el nombre, la fuente tipografica (utilizando las fuentes locales descargadas), el tamaño, la altura y los colores.
    *   Activar el modo de letras alternadas y ajustar individualmente la posicion de cada letra.
    *   Minimizar o expandir secciones del panel lateral haciendo clic en sus cabeceras para optimizar la visualizacion.
    *   Guardar la configuracion directamente de vuelta en el archivo .scad con el boton "Guardar en SCAD".
    *   Compilar y exportar el modelo 3D a un archivo STL ingresando el nombre de salida con el boton "Exportar STL". Los archivos resultantes se almacenan en la carpeta exports/.

## Detalles Tecnicos y Soluciones

*   Visualizacion Fiel de Fuentes: Se lee directamente el archivo binario de la fuente local .ttf mediante la biblioteca opentype.js en el cliente, dibujando las trayectorias de los glifos con su definicion original.
*   Correccion de Huecos e Inversion (Winding Order): Para evitar que las letras se rendericen incompletas (por ejemplo, la A, O, R o D sin su centro hueco), se conservan las coordenadas nativas de opentype.js y se rota la geometria 180 grados en el eje X de Three.js. Esto conserva el algoritmo de orientacion de curvas y garantiza un sombreado y normales de superficie correctos.
*   Seguridad de Archivos: El backend filtra las peticiones de guardado para escribir unicamente los parametros editables definidos en el Customizer de OpenSCAD. Esto previene que se alteren formulas dinamicas o variables internas del archivo original (como la variable colors o la formula del radio del lapiz _r).

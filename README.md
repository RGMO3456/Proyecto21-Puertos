# Proyecto 21 · Prototipo con dos conjuntos de datos independientes (v6, con correcciones y mejoras)

Aplicación web estática (HTML, CSS y JavaScript sin dependencias). Abre `index.html` con doble clic.

## Cómo usarla
1. Escribe un nombre y pulsa «Ingresar sin clave» (o «Ingresar» con clave; el prototipo no guarda ni valida la clave).
2. **Carga de Datos**: un solo botón, «Seleccionar archivos CSV», acepta el CSV de 15,000 registros, el de 30,000 o ambos a la vez; cada archivo se identifica por su cantidad de registros tras validarlo. Los archivos de `data/` son los de prueba, pero puedes elegir cualquier archivo de tu equipo con la estructura correcta.
3. **Ordenación** → «Ejecutar ordenación»; **Búsqueda** → «Ejecutar búsqueda» y «Buscar»; **Reportes**; **Método Alfa**.
4. Cada conjunto tiene sus propios registros, arreglo ordenado, historial, reportes y Método Alfa. Para cambiar de conjunto, vuelve a seleccionar su archivo con «Seleccionar archivos CSV» (es el único control de carga); todo se muestra solo con los datos del conjunto activo.

## Validación al cargar
Extensión .csv; las 10 columnas; enteros, fecha AAAAMMDD válida, decimal y textos no vacíos; y la cantidad de registros del conjunto (15,000 u original / 30,000 ampliado). Si falla algo se muestra el motivo y no se procesa. Los archivos del equipo nunca se modifican.

## Estructura
```
index.html  styles.css  app.js  README.md
assets/ intro.png marina.jpg
data/  registros_puertos_15000.csv  datos_completos_30000.csv
js/    config.js csv.js sorts.js search.js   (sin cambios respecto a la v5)
       log.js bench.js ui.js                 (historial por conjunto, benchmarks persistentes, tablas)
```
Orden de scripts: config, csv, sorts, search, log, bench, ui, app.

## Notas
- Método Alfa = algoritmo más usado (frecuencia, no velocidad). Alfa Usuario y General se guardan en `localStorage` del navegador por conjunto.
- La animación de «Proceso de ordenamiento» es ilustrativa (12 registros); las mediciones son del algoritmo completo sobre todo el conjunto.

## Identidad visual y pantalla de inicio (última revisión)
- El encabezado (también el de la pantalla de registro) y el menú lateral tienen fondo en tonos navales (azul marino profundo, azul océano y azul acero); el logotipo es un símbolo de oleaje del mismo tamaño que el anterior. Solo cambian esos fondos y el símbolo.
- Pantalla de inicio (sin apartado seleccionado): foto `assets/marina.jpg`; en el primer ingreso del usuario, además, el texto «Bienvenido al Proyecto 21: …». En esa pantalla no se muestra el cuadro «Conjunto activo».

## Novedades de esta revisión
- **Bienvenida:** texto «Bienvenido al Proyecto 21: …» integrado en el área de contenido, solo en el primer ingreso de cada usuario (se recuerda en el registro de accesos del navegador). Permanece hasta que se elige un apartado del menú y no redirige a ninguna sección; en ingresos posteriores no se impone una sección predeterminada.
- **Carga de datos:** un solo botón, «Seleccionar archivos CSV», para los CSV de 15,000 y 30,000 registros; se conserva el cuadro de confirmación de carga.
- **Ordenación:** botón, método, cantidad a visualizar, cuadro de resultado, y en una fila «Datos originales», «Proceso de ordenamiento» (animación de carga ilustrativa) y «Última ejecución»; más los registros ordenados.
- **Búsqueda:** sin benchmarking; conserva método, campo, valor, resultado, los tres paneles, la tabla de coincidencias y las opciones del campo.
- **Reportes:** benchmarking de ordenamiento (con la explicación del conteo) y de búsqueda, local y general, con exportación TXT/CSV, más el análisis comparativo.
- **Fuentes:** «Sitios oficiales de consulta» en formato APA 7 con las referencias anteriores y las actuales.
- **Comparaciones = 0:** Counting Sort y Radix Sort no comparan claves; el cero es el valor real y se explica en Reportes.
- Antes (revisión previa): cantidad de registros (límite estable de 1,000 filas), búsqueda lineal con valores disponibles, configuración de apariencia, registro de accesos y benchmark local/general guardado en `localStorage`.

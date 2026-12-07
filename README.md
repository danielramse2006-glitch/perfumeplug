# Perfume Plug México

Demo estática para GitHub Pages. La portada, el catálogo, la bolsa y el panel funcionan con HTML, CSS y JavaScript sin compilación.

## Archivos para publicar

Subir index.html, estilos.css, catalogo.js, tienda.js y los archivos perfume-N.png. En GitHub Pages seleccionar la raíz de la rama que contiene index.html. Para probar en la PC, abrir index.html en el navegador.

## Recorrido

1. Activar «Compartir actividad de esta demo» al pie de la tienda.
2. Buscar con el botón Buscar, abrir un perfume y agregarlo a la bolsa.
3. Generar un pedido con un nombre y un código postal ficticios.
4. Abrir «Panel demo», revisar el folio y cambiar su estado a Pagado para ver la venta de prueba.
5. En Actividad reciente, usar «Exportar actividad» para descargar el archivo perfume-plug-actividad.txt.

La bolsa, el inventario, los pedidos y la actividad se conservan en el navegador. Los precios, las existencias, los roles y el proceso de venta son de demostración. Las dos fotos faltantes se muestran con un aviso. Las cuatro identificaciones probables tienen compra deshabilitada. Quedan fuera las tres cajas sin identificación confirmada.

## Registro remoto en una fase posterior

GitHub Pages aloja archivos estáticos. Para que una visita genere un TXT remoto, se necesita un endpoint del lado servidor que reciba, valide y guarde eventos con el consentimiento del visitante. Si el archivo debe vivir en GitHub, ese servidor puede publicar lotes de eventos en un repositorio privado y guardar su credencial fuera del sitio. Otra opción en el alojamiento definitivo es escribir el TXT fuera de la carpeta pública y mostrarlo en un panel autenticado.

Los eventos de la demo contienen hora, acción e identificadores de perfumes. Los nombres y códigos postales de pedidos y los textos libres de búsqueda quedan fuera del TXT.


# LinkedIn — Comentarios con Giscus en Astro

- **Imagen**: `src/assets/images/linkedin/comentarios-con-giscus-en-astro.png` (1200x1200)
- **Enlace**: va en el **primer comentario**, no en el cuerpo.

---

## Publicación

Mi sistema de comentarios funcionaba perfecto. Hasta que alguien navegaba a una segunda entrada.

A principios de julio monté el componente de comentarios de mi blog con Giscus: se apoya en GitHub Discussions, así que sale gratis, sin anuncios, sin base de datos y con la moderación en el propio repositorio. Lo dejé funcionando, escribí cómo lo había hecho y pasé a otra cosa.

El fallo lo encontré semanas después, navegando por mi propio blog: los comentarios cargaban si entrabas directo a una entrada, pero desaparecían al pasar de una entrada a otra.

La culpa era mía, por dar por hecho algo que con View Transitions deja de ser cierto: que un script se ejecuta en cada página.

Con ClientRouter una navegación no recarga nada. El router pide el HTML nuevo, sustituye el body y reconcilia el head. Y compara los scripts: si el de la página nueva es idéntico al de la anterior, no lo vuelve a ejecutar. Como todas mis entradas emiten el mismo script inline, en una navegación entrada → entrada no se ejecutaba ni una vez más.

El IntersectionObserver seguía vivo observando un nodo que ya no existía, y el iframe se había ido con el swap.

La regla que me llevo:

→ Lo que vive en window o document sobrevive al swap. Se registra una sola vez.
→ Lo que vive en el DOM de la página muere con él. Se reconstruye en astro:page-load.

Todo lo que toque el DOM va dentro de una función idempotente que se vuelve a llamar en cada navegación. Nada suelto dentro del script.

He actualizado el artículo con todo: el montaje de Giscus paso a paso, la sincronización del tema oscuro y las trampas de View Transitions, una a una. Enlace en el primer comentario 👇

#Astro #JavaScript #DesarrolloWeb #Frontend #WebPerformance

---

## Primer comentario

Artículo completo, con el componente entero y las trampas explicadas una a una:

https://ivanalbizu.eu/blog/comentarios-con-giscus-en-astro/

---

## Notas

- El gancho está en la primera línea a propósito: en móvil LinkedIn corta sobre los 140 caracteres y solo se ve eso antes del "ver más".
- Sin enlaces en el cuerpo: LinkedIn penaliza el alcance de las publicaciones que sacan al usuario fuera. De ahí el enlace en el primer comentario.
- Sin markdown: LinkedIn no lo renderiza. Las flechas y los saltos de línea hacen el trabajo de formato.

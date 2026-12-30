// @ts-check

/**
 * Nodo generado desde Markdown (`tagName`, `properties`) o escrito como JSX en un
 * .mdx (`name`, `attributes`).
 *
 * @typedef {object} HastNode
 * @property {string} type
 * @property {string} [tagName]
 * @property {string | null} [name]
 * @property {Record<string, unknown>} [properties]
 * @property {{ name?: string, value?: unknown }[]} [attributes]
 * @property {HastNode[]} [children]
 * @property {string} [value]
 */

/** @param {HastNode} node */
const isLink = (node) => node.tagName === 'a' || node.name === 'a';

/** @param {HastNode} node */
const opensInNewTab = (node) =>
  node.properties?.target === '_blank' ||
  node.attributes?.some(({ name, value }) => name === 'target' && value === '_blank');

/**
 * Plugin rehype: añade a los enlaces `target="_blank"` del contenido el aviso para
 * lectores de pantalla. El icono visible lo pone global.scss.
 */
export default function rehypeNewTabLinks() {
  /** @param {HastNode} node */
  return function visit(node) {
    if (isLink(node) && opensInNewTab(node)) {
      node.children = [
        // GFM autoenlaza las URLs escritas como texto aunque ya estén dentro de un <a>.
        // El navegador separa los enlaces anidados y dejaría vacío el exterior.
        ...(node.children ?? []).flatMap((child) => (isLink(child) ? (child.children ?? []) : child)),
        {
          type: 'element',
          tagName: 'span',
          properties: { className: ['visually-hidden'] },
          children: [{ type: 'text', value: ' en nueva ventana' }],
        },
      ];
    }
    node.children?.forEach((child) => visit(child));
  };
}

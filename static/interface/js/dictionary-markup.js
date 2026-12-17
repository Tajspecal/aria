export function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function dictStyle(colors, collection) {
  const color = colors.find(item => item.id === collection?.color) || colors[0];
  return '--dc:' + color.c + ';--dbg:' + color.bg;
}

export function swatchRow(colors, attr, selected) {
  return colors.map(color =>
    '<button type="button" class="swatch ' + (color.id === selected ? 'on' : '') +
    '" ' + escapeHtml(attr) + '="' + escapeHtml(color.id) +
    '" style="--swatch-color:' + escapeHtml(color.c) +
    '" aria-label="' + escapeHtml(color.id) + '"></button>'
  ).join('');
}

export function dictionaryScreenHeader(homeUrl, title, translate) {
  return '<div class="dict-screen-header">' +
    '<a class="dict-screen-back" href="' + escapeHtml(homeUrl) + '">' +
      escapeHtml(translate('dict_back_to_dictionary')) +
    '</a>' +
    '<div class="dict-screen-heading-row">' +
      '<h1 class="dict-title">' + escapeHtml(title) + '</h1>' +
      '<button type="button" class="review-settings-btn" id="review-author-toggle" aria-pressed="false" disabled>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>' +
        '<span>' + escapeHtml(translate('review_show_my_author')) + '</span>' +
      '</button>' +
    '</div>' +
  '</div>';
}

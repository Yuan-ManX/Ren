// Keys are the site's path segments and the Studio URL's lang parameter.
// "tag" is the BCP 47 value used for lang and hreflang.
export const languages = {
  en:      {tag:'en',    code:'EN', name:'English',  label:'Language'},
  zh:      {tag:'zh-CN', code:'简中', name:'简体中文', label:'语言'},
  'zh-tw': {tag:'zh-TW', code:'繁中', name:'繁體中文', label:'語言'},
  ja:      {tag:'ja',    code:'JA', name:'日本語',   label:'言語'},
  ko:      {tag:'ko',    code:'KO', name:'한국어',   label:'언어'},
  es:      {tag:'es',    code:'ES', name:'Español',  label:'Idioma'},
  fr:      {tag:'fr',    code:'FR', name:'Français', label:'Langue'},
  de:      {tag:'de',    code:'DE', name:'Deutsch',  label:'Sprache'}
}

export function resolveLanguage(value) {
  const key = value?.toLowerCase()
  if (key === 'zh-cn') return 'zh'
  return Object.hasOwn(languages,key) ? key : 'en'
}

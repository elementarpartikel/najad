// Import just the SVG renderer. The ABC synthesizer and its soundfont loader are unnecessary.
declare module 'abcjs/src/api/abc_tunebook_svg.js' {
  import { renderAbc } from 'abcjs'
  export default renderAbc
}

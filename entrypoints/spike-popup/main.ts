// M2-0 F: popup sizing probe (dev only). Renders a box of the requested CSS size with a ruler
// and prints what the browser reports, so the real popup size limits and zoom effects can be read.
const params = new URLSearchParams(location.search);
const w = Number(params.get('w') ?? 360);
const h = Number(params.get('h') ?? 560);
document.documentElement.style.margin = '0';
document.body.style.cssText = `margin:0;width:${w}px;font:12px system-ui,sans-serif`;
const box = document.getElementById('box')!;
box.style.cssText = `height:${h}px;width:${w}px;box-sizing:border-box;border:2px solid #2b6cb0;background:repeating-linear-gradient(to bottom,#f3f8fe 0,#f3f8fe 99px,#2b6cb0 99px,#2b6cb0 100px)`;
const info = document.getElementById('info')!;
function render() {
  const de = document.documentElement;
  info.textContent = [
    `requested ${w}x${h} CSS px`,
    `innerWidth x innerHeight: ${innerWidth} x ${innerHeight}`,
    `outerWidth x outerHeight: ${outerWidth} x ${outerHeight}`,
    `devicePixelRatio: ${devicePixelRatio}`,
    `documentElement client/scroll H: ${de.clientHeight} / ${de.scrollHeight}`,
    `outer scrollbar needed: ${de.scrollHeight > de.clientHeight}`,
    `visualViewport scale: ${window.visualViewport?.scale}`,
  ].join('\n');
}
render();
addEventListener('resize', render);
setTimeout(render, 300);

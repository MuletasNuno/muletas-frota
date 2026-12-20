const themes = {
    Floresta: ['#08765e','#102c28','#f4f7f7'],
    Oceano: ['#235cca','#122345','#eef5ff'],
    Violeta: ['#7243b5','#302149','#f6f2fa'],
    Cobre: ['#ac4823','#38261f','#fff7ef']
}
const colors = ['accent','menu','canvas']

// Escolhe o texto com maior contraste para cada fundo.
function ink(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
        const c = parseInt(pair,16)/255
        return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4
    })
    return .2126*r + .7152*g + .0722*b > .179 ? '#000000' : '#ffffff'
}

function applyTheme(palette) {
    colors.forEach((key,i) => {
        const style = document.documentElement.style
        style.setProperty('--'+key,palette[i])
        style.setProperty('--'+key+'-ink',ink(palette[i]))
    })
    document.querySelector('aside img').style.filter =
        ink(palette[1]) === '#ffffff' ? 'brightness(0) invert(1)' : 'brightness(0)'
    localStorage.muletasColors = JSON.stringify(palette)
}

function settings() {
    const values = JSON.parse(localStorage.muletasColors)
    const presets = Object.entries(themes).map(([name,palette]) =>
        `<button onclick="applyTheme(themes.${name});render()">
          <span style="background:${palette[0]}"></span>${name}</button>`).join('')
    const inputs = ['Botões','Menu','Fundo'].map((name,i) =>
        `<label>${name}<input type="color" value="${values[i]}"
        oninput="applyTheme(Array.from(document.querySelectorAll('.palette input'), el=>el.value))"></label>`).join('')
    return `<article class="palette"><h2>Cores da aplicação</h2>
      <p>As alterações ficam guardadas neste dispositivo.</p>
      <div>${presets}</div><div>${inputs}</div>
      <button onclick="applyTheme(themes.Floresta);render()">Repor cores originais</button></article>`
}
applyTheme(JSON.parse(localStorage.muletasColors || 'null') || themes.Floresta)
if (/; wv\)/.test(navigator.userAgent)) document.querySelector("aside > button").style.display = "none";

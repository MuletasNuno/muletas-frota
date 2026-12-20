localStorage.removeItem("keyMuletas");
const $ = selector => document.querySelector(selector);

const modal = $("dialog");

const pages = [ "Visão geral", "Frota", "Revisões", "Stock", "Histórico", "Definições" ];

const paths = [ "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z", "M3 17V9l3-5h12l3 5v8H3zm0-8h18M6 13h2m8 0h2M5 17v3m14-3v3", "M14 4a6 6 0 0 0-7 8l-5 6 4 4 6-6a6 6 0 0 0 8-7l-4 4-5-5z", "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10M8 5l9 5", "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2" ];

paths.push("M3 6h5m4 0h9M3 18h10m4 0h4M8 3h4v6H8zM13 15h4v6h-4z");
function icon(i) {
    return '<svg viewBox="0 0 24 24"><path d="' + paths[i] + '"/></svg>';
}

const escapeText = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const km = value => Number(value).toLocaleString("pt-PT") + " km";

const date = () => (new Date).toLocaleDateString("sv-SE");

const displayDate = d => d.split("-").reverse().join("/");

let state, tab = 0;

$("#today").textContent = (new Date).toLocaleDateString("pt-PT", {
    dateStyle: "long"
});

async function api(body = {}) {
    const response = await fetch("/api", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: sessionStorage.keyMuletas || ""
        },
        body: JSON.stringify(body)
    });
    const result = await response.json();
    if (response.status === 401) {
        const key = prompt(result);
        if (key) {
            sessionStorage.keyMuletas = key.trim();
            return api(body);
        }
    }
    if (!response.ok) throw Error(result);
    state = result;
}

function backup() {
    if (!state) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([ JSON.stringify(state.data) ], {
        type: "application/json"
    }));
    link.download = "Muletas-" + date() + ".json";
    link.click();
}

const remaining = v => v.next - v.km;

const low = i => i.qty <= i.min;

function badge(label, color = "") {
    return '<b class="' + color + '">' + label + "</b>";
}

function statusVehicle(v) {
    const n = remaining(v);
    if (n < 0) return badge(km(-n) + " em atraso", "red");
    if (!n) return badge("Rever agora", "red");
    return badge("Faltam " + km(n), n <= 1e3 ? "orange" : "");
}

function button(label, action, style = "") {
    return '<button class="' + style + '" onclick="' + action + '">' + label + "</button>";
}

function panel(title, headers, rows, empty, action = "") {
    return `<article><div class="row"><h2>${title}</h2>${action}</div>\n ${rows.length ? `<div class="scroll"><table><thead><tr>${headers.map(h => "<th>" + h + "</th>").join("")}</tr></thead>\n <tbody>${rows.map(row => "<tr>" + row.map((c, i) => '<td data-label="' + headers[i] + '">' + c + "</td>").join("") + "</tr>").join("")}</tbody></table></div>` : '<div class="empty">' + empty + "</div>"}</article>`;
}

function render(index = tab) {
    tab = index;
    $("nav").innerHTML = pages.map((name, i) => button(icon(i) + name, "render(" + i + ")", i === tab ? "active" : "")).join("");
    const {vehicles: vehicles, items: items, history: history} = state.data;
    const sorted = [ ...vehicles ].sort((a, b) => remaining(a) - remaining(b));
    const alerts = sorted.filter(v => remaining(v) <= 1e3);
    const shortage = items.filter(low);
    const actions = [ [ "Nova viatura", "vehicle()" ], [ "Nova viatura", "vehicle()" ], [ "Registar revisão", "service()" ], [ "Novo material", "material()" ] ];
    let html = `<div class="row"><h1>${pages[tab]}</h1>${actions[tab] ? button("＋ " + actions[tab][0], actions[tab][1], "primary") : ""}</div>`;
    if (!tab) {
        html += '<div class="cards">' + [ vehicles.length, alerts.length, items.length, shortage.length ].map((n, i) => `<button onclick="render(${[ 1, 2, 3, 3 ][i]})"><i>${icon([ 1, 2, 3, 3 ][i])}</i><span>${[ "Viaturas", "Revisões a fazer", "Materiais", "Stock baixo" ][i]}</span><strong>${n}</strong></button>`).join("") + "</div>";
    } else if (tab === 5) html += settings(); else html += '<input type="search" placeholder="Pesquisar nesta página…" aria-label="Pesquisar" oninput="search(this.value)">';
    if (tab <= 2) {
        const list = tab === 0 ? sorted.slice(0, 5) : tab === 1 ? vehicles : sorted;
        html += panel(tab === 1 ? "Viaturas" : "Próximas revisões", [ "Viatura", "Quilometragem", "Próxima revisão", "Estado", "" ], list.map(v => {
            const id = vehicles.indexOf(v);
            return [ escapeText(v.plate) + "<small>" + escapeText(v.model) + "</small>", km(v.km), km(v.next), statusVehicle(v), button("Revisão", "service(" + id + ")") + (tab === 1 ? button("Editar / km", "vehicle(" + id + ")") : "") ];
        }), "Adicione uma viatura para acompanhar as revisões.", !tab ? button("Ver todas →", "render(2)") : "");
        if (tab === 2) html += "<p>O painel assinala revisões em atraso ou a menos de 1 001 km.</p>";
    }
    if (!tab || tab === 3) {
        html += panel(tab ? "Inventário" : "Stock baixo", [ "Material", "Local", "Disponível", "Mínimo", "Estado", "" ], (tab ? items : shortage).map(i => {
            const id = items.indexOf(i);
            return [ escapeText(i.name) + "<small>" + escapeText(i.ref) + "</small>", escapeText(i.place), Number(i.qty) + " " + escapeText(i.unit), Number(i.min), low(i) ? badge(i.qty ? "Repor" : "Esgotado", i.qty ? "orange" : "red") : badge("Normal"), button("Entrada / saída", "move(" + id + ")") + button("Editar", "material(" + id + ")") ];
        }), items.length ? "Todos os materiais estão acima do mínimo." : "Ainda não há materiais em stock.", !tab ? button("Abrir stock →", "render(3)") : "");
    }
    if (tab === 2 || tab === 4) {
        html += panel(tab === 2 ? "Revisões realizadas" : "Atividade", [ "Data", "Operação", "Registo", "Detalhes" ], history.filter(h => tab === 4 || h.type === "Revisão").map(h => [ displayDate(h.date), h.type, h.name, h.note ].map(escapeText)), "Sem registos.");
    }
    $("#page").innerHTML = html;
}

function search(term) {
    document.querySelectorAll("tbody tr").forEach(row => row.hidden = !row.textContent.toLowerCase().includes(term.toLowerCase()));
}

function input(name, label, value = "", type = "text", required = true) {
    return `<label>${label}<input name="${name}" type="${type}" value="${escapeText(value)}" maxlength="160" \n ${required ? "required" : ""} ${type === "number" ? 'min="0" max="999999999" step="1"' : type === "date" ? 'max="' + date() + '"' : ""}></label>`;
}

const number = (name, label, value) => input(name, label, value, "number");

function edit(title, fields, apply) {
    $("#fields").innerHTML = "<h2>" + title + "</h2>" + fields;
    $("#error").textContent = "";
    modal.showModal();
    $("form").onsubmit = async event => {
        event.preventDefault();
        const submit = $("footer .primary");
        submit.disabled = true;
        try {
            const values = {};
            for (const field of $("form").querySelectorAll("input,select")) {
                if (field.required && !field.value.trim()) throw Error("Preencha os campos obrigatórios.");
                values[field.name] = field.type === "number" ? Number(field.value) : field.value.trim();
            }
            const data = structuredCloneSafe(state.data);
            const log = apply(values, data);
            data.history.unshift({
                date: date(),
                ...log
            });
            await api({
                data: data,
                version: state.version
            });
            modal.close();
            render();
        } catch (e) {
            $("#error").textContent = e.message;
        } finally {
            submit.disabled = false;
        }
    };
}

function structuredCloneSafe(data) {
    return JSON.parse(JSON.stringify(data));
}

function vehicle(id) {
    const v = state.data.vehicles[id] || {};
    edit(id == null ? "Nova viatura" : "Editar viatura", input("plate", "Matrícula", v.plate) + input("model", "Marca e modelo", v.model) + number("km", "Quilometragem atual", v.km) + number("next", "Próxima revisão aos (km)", v.next), (x, d) => {
        x.plate = x.plate.toUpperCase();
        const normalize = s => s.replace(/[- ]/g, "");
        if (d.vehicles.some((a, i) => i !== id && normalize(a.plate) === normalize(x.plate))) throw Error("Matrícula repetida.");
        d.vehicles[id ?? d.vehicles.length] = x;
        return {
            type: id == null ? "Nova viatura" : "Atualização",
            name: x.plate,
            note: km(x.km) + " · Revisão aos " + km(x.next)
        };
    });
}

function service(id = 0) {
    const list = state.data.vehicles;
    if (!list.length) {
        alert("Adicione primeiro uma viatura.");
        return vehicle();
    }
    edit("Registar revisão", '<label>Viatura<select name="id">' + list.map((v, i) => `<option value="${i}" ${id === i ? "selected" : ""}>${escapeText(v.plate)} · ${km(v.km)}</option>`).join("") + "</select></label>" + input("date", "Data", date(), "date") + number("km", "Km na revisão", list[id].km) + number("next", "Próxima revisão aos (km)") + input("note", "Trabalhos realizados"), (x, d) => {
        const v = d.vehicles[x.id];
        if (x.next <= x.km) throw Error("Indique uma quilometragem superior para a próxima revisão.");
        v.km = Math.max(v.km, x.km);
        v.next = x.next;
        return {
            type: "Revisão",
            date: x.date,
            name: v.plate,
            note: km(x.km) + " · " + x.note + " · Próxima aos " + km(x.next)
        };
    });
    $("select").onchange = e => $("[name=km]").value = list[e.target.value].km;
}

function material(id) {
    const i = state.data.items[id] || {};
    edit(id == null ? "Novo material" : "Editar material", input("name", "Material", i.name) + input("ref", "Referência", i.ref) + input("place", "Localização (opcional)", i.place, "text", false) + input("unit", "Unidade", i.unit || "un") + (id == null ? number("qty", "Quantidade inicial", 0) : "") + number("min", "Stock mínimo", i.min ?? 0), (x, d) => {
        if (d.items.some((a, j) => j !== id && a.ref.toLowerCase() === x.ref.toLowerCase())) throw Error("Referência repetida.");
        x.qty = x.qty ?? i.qty;
        d.items[id ?? d.items.length] = x;
        return {
            type: id == null ? "Novo material" : "Atualização",
            name: x.ref,
            note: x.name + " · " + x.qty + " " + x.unit
        };
    });
}

function move(id) {
    const i = state.data.items[id];
    edit("Movimento de stock", "<p>" + escapeText(i.name) + " · " + Number(i.qty) + " " + escapeText(i.unit) + "</p>" + '<label>Operação<select name="type"><option>Entrada</option><option>Saída</option></select></label>' + number("qty", "Quantidade", 1) + input("note", "Matrícula ou motivo (opcional)", "", "text", false), (x, d) => {
        const item = d.items[id];
        item.qty += x.type === "Entrada" ? x.qty : -x.qty;
        if (!x.qty || item.qty < 0) throw Error("Quantidade inválida ou stock insuficiente.");
        return {
            type: x.type,
            name: i.ref + " · " + i.name,
            note: x.qty + " " + i.unit + " · Saldo " + item.qty + " " + x.note
        };
    });
}

api().then(() => render()).catch(e => $("#page").textContent = e.message + " Atualize a página para tentar novamente.");

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
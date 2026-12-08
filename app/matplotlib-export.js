/* Render the exported series with Matplotlib. The data are embedded in the script. */
(() => {
 'use strict';
 const template=String.raw`
# Esegui con Python 3 e Matplotlib: python3 grafico.py
# Modifica DATI, i parametri di disegno o le chiamate Matplotlib qui sotto.
import json
from matplotlib import pyplot as plt
from matplotlib.ticker import AutoMinorLocator

DATI = json.loads(__DATA__)

def testo(valore):
    # Le etichette sono testo letterale, anche quando contengono il simbolo $.
    return valore.replace("$", r"\$")

def asse(label, unita):
    return f"{label} ({unita})" if unita else label

def disegna(ax, grafico):
    destra = ax.twinx() if any(s["axis"] == "B" for s in grafico["series"]) else None
    ax.set_xscale("log" if grafico["logX"] else "linear")
    ax.set_xlim(grafico["view"])
    for current in (ax, destra):
        if current is not None:
            current.set_yscale("log" if grafico["logY"] else "linear")
    ax.set_facecolor(DATI["panel"])
    if DATI["grid"]:
        ax.grid(True, color=DATI["grid"], linewidth=0.6)
        ax.set_axisbelow(True)
    if DATI["ticksInside"]:
        ax.tick_params(which="both", direction="in")
        if not grafico["logX"]:
            ax.xaxis.set_minor_locator(AutoMinorLocator())
        if not grafico["logY"]:
            ax.yaxis.set_minor_locator(AutoMinorLocator())
    if grafico["residual"]:
        ax.axhline(0, color="0.35", linestyle="--", linewidth=1)
    if grafico["label"]:
        ax.set_title(testo(grafico["label"]), loc="left")
    ax.set_xlabel(testo(asse(grafico["xLabel"], grafico["xUnit"])))
    ax.set_ylabel(testo(asse(grafico["yLabel"], grafico["yUnit"])))
    if destra is not None:
        destra.set_ylabel(testo(asse(grafico["yLabel"] or "Asse destro", grafico["yUnit"])))
    handles = []
    for s in grafico["series"]:
        current = destra if s["axis"] == "B" else ax
        x = [row[0] for row in s["points"]]
        y = [float("nan") if row[1] is None else row[1] for row in s["points"]]
        errors = [(row[0], row[1], row[2]) for row in s["points"] if row[1] is not None and row[2] is not None]
        if errors:
            ex, ey, eu = zip(*errors)
            current.errorbar(ex, ey, yerr=eu, fmt="none", ecolor=s["color"], capsize=3)
        curve, = current.plot(x, y, color=s["color"], linewidth=s["width"],
                          linestyle="-" if s["line"] else "None",
                          marker=s["marker"], markersize=s["size"],
                          zorder=3 if s["marker"] else 2, label=testo(s["label"]))
        if s["line"] and s["dash"]:
            curve.set_dashes(s["dash"])
        if s["legend"]:
            handles.append((curve, testo(s["label"])))
    for guide in grafico["guides"]:
        ax.axvline(guide["x"], color="0.55", linestyle=":", linewidth=1)
        ax.text(guide["x"], .97, testo(guide["label"]), transform=ax.get_xaxis_transform(),
                va="top", fontsize=9, clip_on=True)
    if grafico["note"]:
        ax.text(0, -.26, testo(grafico["note"]), transform=ax.transAxes, fontsize=9, va="top", wrap=True)
    return handles

fig, axes = plt.subplots(len(DATI["plots"]), 1, squeeze=False, layout="constrained",
                         figsize=(12.8, 7.2) if DATI["wide"] else (10, 4.2 + 2.4*(len(DATI["plots"])-1)),
                         gridspec_kw={"height_ratios": [0.55 if p["residual"] else 1 for p in DATI["plots"]]})
fig.suptitle(testo(DATI["title"]))
voci = {}
for ax, plot in zip(axes[:, 0], DATI["plots"]):
    for handle, label in disegna(ax, plot):
        voci.setdefault(label, handle)
if DATI["legend"] and (voci or DATI["parameters"]):
    from matplotlib.lines import Line2D
    for value in DATI["parameters"]:
        voci.setdefault(testo(value), Line2D([], [], linestyle="None"))
    fig.legend(voci.values(), voci.keys(),
               loc="outside upper right", ncols=min(3, len(voci)),
               fontsize=9, frameon=True)
fig.savefig("grafico.svg")
plt.show()
`;
 function source(payload){
  const json=JSON.stringify(payload,null,2).replaceAll("'",'\\u0027');
  return template.trimStart().replace('__DATA__',()=>"r'''\n"+json+"\n'''");
 }
 window.MatplotlibExport={source};
})();

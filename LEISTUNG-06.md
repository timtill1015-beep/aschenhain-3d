# Aschenhain 0.6: Rendervergleich

Vier feste Kamerastandorte, gleicher Blick und gleicher Browser für 0.5 und 0.6. Desktop: 960 × 600. Mobile Emulation: 390 × 844 mit Touch. Die Hardware des Testbrowsers ist nicht repräsentativ; die Zahlen sind keine FPS-Prognose.

| Modus | Ort | Dreiecke 0.5 → 0.6 | Draw Calls 0.5 → 0.6 |
|---|---|---:|---:|
| Desktop | Kohlenwacht | 248477 → 245341 | 98 → 111 |
| Desktop | Waldrand | 239045 → 231205 | 77 → 87 |
| Desktop | Glutlichtung | 231311 → 220335 | 59 → 67 |
| Desktop | Mondpforte | 222877 → 205629 | 39 → 43 |
| Handy | Kohlenwacht | 77928 → 72152 | 99 → 106 |
| Handy | Waldrand | 107071 → 101295 | 134 → 141 |
| Handy | Glutlichtung | 73117 → 65897 | 79 → 84 |
| Handy | Mondpforte | 55057 → 46393 | 53 → 56 |

Geländekacheln teilen sich die identischen Positionen, Normalen, Farben und UV-Koordinaten des ursprünglichen Netzes. Nur die Indexlisten und Begrenzungen sind pro Kachel getrennt. Es gibt keine zusätzlichen Assets. Animationen laufen in den ohnehin gedrosselten Menüs nur noch bei tatsächlich gezeichneten Frames.

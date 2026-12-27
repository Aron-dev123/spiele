/**
 * Eine Uhr, die auch im Hintergrund tickt. Verdeckte Fenster dürfen nur noch einmal je Sekunde von
 * selbst etwas tun, und gezeichnet wird dort gar nicht. Für einen Nebenarbeiter gilt das nicht, er
 * weckt das Fenster von außen. Zurück kommt, wie man die Uhr anhält.
 */
export function hintergrunduhr(beiTick: () => void, millisekunden = 8): () => void {
  const quelle = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${millisekunden})`], { type: 'text/javascript' }));
  const arbeiter = new Worker(quelle);
  URL.revokeObjectURL(quelle);
  arbeiter.onmessage = beiTick;
  return () => arbeiter.terminate();
}

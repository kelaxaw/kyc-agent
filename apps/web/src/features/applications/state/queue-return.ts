interface QueuePosition {
  locationKey: string;
  row: string;
  scrollY: number;
}

let lastPosition: QueuePosition | undefined;

export function rememberQueueRow(locationKey: string, row: string) {
  lastPosition = { locationKey, row, scrollY: window.scrollY };
}

export function recalledQueuePosition(locationKey: string) {
  return lastPosition?.locationKey === locationKey ? lastPosition : undefined;
}

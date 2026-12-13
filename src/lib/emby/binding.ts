// Which Emby client (by its stable DeviceId) belongs to a room's TV box. Keyed
// by the HA device id so renaming the box or reusing an entity ID after a swap
// cannot point a room at another room's TV.

export const bindingKey = (haDeviceId: string | undefined, entity: string): string =>
  `room-remote:emby:${haDeviceId || entity}`;

// Key used by earlier builds; moved across the first time it is read.
const legacyKey = (entity: string): string => `emby_binding:${entity}`;

function parse(raw: string | null): string | undefined {
  try {
    return raw ? (JSON.parse(raw) as { deviceId?: string }).deviceId : undefined;
  } catch {
    return undefined;
  }
}

// Read without changing anything (used by the Settings panel).
export function peekBinding(haDeviceId: string | undefined, entity: string): string | undefined {
  try {
    return parse(
      localStorage.getItem(bindingKey(haDeviceId, entity)) ?? localStorage.getItem(legacyKey(entity))
    );
  } catch {
    return undefined;
  }
}

export function loadBinding(haDeviceId: string | undefined, entity: string): string | undefined {
  const id = peekBinding(haDeviceId, entity);
  try {
    if (localStorage.getItem(legacyKey(entity)) !== null) {
      if (id) saveBinding(haDeviceId, entity, id);
      localStorage.removeItem(legacyKey(entity));
    }
  } catch {
    /* storage unavailable */
  }
  return id;
}

export function saveBinding(haDeviceId: string | undefined, entity: string, embyDeviceId: string): void {
  try {
    localStorage.setItem(bindingKey(haDeviceId, entity), JSON.stringify({ deviceId: embyDeviceId }));
  } catch {
    /* storage unavailable */
  }
}

export function clearBinding(haDeviceId: string | undefined, entity: string): void {
  try {
    localStorage.removeItem(bindingKey(haDeviceId, entity));
    localStorage.removeItem(legacyKey(entity));
  } catch {
    /* storage unavailable */
  }
}

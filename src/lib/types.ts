// Config shape (rooms.json) and the HA-style entity state shape.
// Mock data in phase 1 is shaped exactly like HA states so phase 2 swaps the
// data source without rewriting the components.

export interface NamedEntity {
  name: string;
  entity: string;
  // Device IP, populated for TV media players so the Emby guide can match by
  // RemoteEndPoint rather than guessing from the device name.
  ip?: string;
  // Media players only: the integration and HA device they come from.
  platform?: string;
  deviceId?: string;
  // The remote.* entity that belongs to the same device, when the integration
  // exposes one (Apple TV, Android/Google TV). `back` is the command that means
  // "go back one screen" on that platform — Apple TV calls it 'menu'.
  remote?: { entity: string; back: string };
}

export interface Room {
  id: string;
  name: string;
  icon: string;
  // A card renders only if its key is present in the room config.
  lights?: NamedEntity[];
  power?: NamedEntity[]; // switchable sockets/plugs, shown with lights
  scenes?: NamedEntity[];
  climate?: { entity: string };
  weather?: string; // a home-level weather.* entity, shown beside climate
  media?: NamedEntity[];
  soundModes?: NamedEntity[];
  covers?: NamedEntity[];
}

// Mirrors home-assistant-js-websocket's HassEntity (the bits we use).
export interface EntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
}

export type EntityMap = Record<string, EntityState>;

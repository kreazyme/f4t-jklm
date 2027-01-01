export const version =
  typeof __ROOM_VERSION__ === "string" ? __ROOM_VERSION__ : "test";
const origin = "https://www.free4talk.com";
export function connect(
  { start, update, receive, mute, progress = (_step) => {} },
  win = window,
) {
  const parent = win.parent;
  if (!parent || parent === win) throw Error("Open inside a Free4Talk room");
  let live = false,
    closed = false,
    ready = false,
    peers = [];
  const room = {
    me: null,
    players: [],
    mode: null,
    send(ids, data, protocol = "TCP") {
      if (!live || closed || !["TCP", "UDP"].includes(protocol)) return false;
      const to = [...new Set([].concat(ids))].filter(
        (id) => id !== room.me.id && room.players.some((p) => p.id === id),
      );
      if (!to.length) return false;
      parent.postMessage(
        {
          cmd: "MESSAGE",
          protocol,
          to: to.join("|"),
          data: { ...data, version },
        },
        origin,
      );
      return true;
    },
    broadcast(data, protocol) {
      return room.send(
        room.players.map((p) => p.id),
        data,
        protocol,
      );
    },
    close() {
      closed = true;
      win.removeEventListener("message", handle);
    },
  };
  function idOf(value) {
    if (Number.isSafeInteger(value)) return String(value);
    return typeof value === "string" &&
      value.length <= 256 &&
      !value.includes("|")
      ? value
      : "";
  }
  function participant(value) {
    const id = idOf(value?.id);
    if (!id || !["OWNER", "GUEST"].includes(value.role)) return null;
    return { id, role: value.role };
  }
  function handle(event) {
    if (closed || event.source !== parent || event.origin !== origin) return;
    const { cmd, data, from } = event.data ?? {};
    switch (cmd) {
      case "ME": {
        const me = participant(data);
        if (!me) {
          if (!live) progress("Invalid ME from Free4Talk");
          return;
        }
        room.me = me;
        break;
      }
      case "PARTICIPANT_LIST":
        if (!Array.isArray(data)) return;
        peers = data.map(participant).filter(Boolean);
        break;
      case "DISPLAY_MODE":
        if (!["NORMAL", "MINIMIZED"].includes(data)) return;
        room.mode = data;
        mute(data === "MINIMIZED");
        break;
      case "READY":
        if (ready) return;
        ready = true;
        break;
      case "MESSAGE": {
        const sender = idOf(from);
        if (
          live &&
          sender !== room.me.id &&
          room.players.some((p) => p.id === sender) &&
          data &&
          typeof data === "object" &&
          !Array.isArray(data)
        )
          receive(sender, data, room);
        return;
      }
      default:
        return;
    }
    // Some parents report only peers. ME is authoritative for this iframe.
    if (!room.me) {
      progress("Waiting for Free4Talk · ME");
      return;
    }
    const roster = new Map(peers.map((p) => [p.id, p]));
    if (!roster.has(room.me.id)) {
      // A host must be able to open the lobby even when it has no peers.
      room.players = [room.me, ...roster.values()];
    } else {
      roster.set(room.me.id, room.me);
      room.players = [...roster.values()];
    }
    if (!ready) {
      progress("Waiting for Free4Talk · READY");
      return;
    }
    if (!live) {
      live = true;
      if (!room.mode) mute(true);
      start(room);
    } else update(room, cmd);
  }
  win.addEventListener("message", handle);
  progress("Waiting for Free4Talk · handshake");
  parent.postMessage({ cmd: "READY" }, origin);
  return room;
}

const origin = 'https://www.free4talk.com'
export function connect({start, update, receive, mute}, win = window) {
  const parent = win.parent
  if (!parent || parent === win) throw Error('Open inside a Free4Talk room')
  let live = false, closed = false
  const room = {
    me: null, players: [], mode: null,
    send(ids, data, protocol = 'TCP') {
      if (!live || closed || !['TCP','UDP'].includes(protocol)) return false
      const to = [...new Set([].concat(ids))].filter(id =>
        id !== room.me.id && room.players.some(p => p.id === id))
      if (!to.length) return false
      parent.postMessage({cmd:'MESSAGE', protocol, to:to.join('|'), data}, origin)
      return true
    },
    broadcast(data, protocol) {
      return room.send(room.players.map(p => p.id), data, protocol)
    },
    close() {
      closed = true
      win.removeEventListener('message', handle)
    }
  }
  const valid = p => typeof p?.id === 'string' && p.id && !p.id.includes('|')
    && ['OWNER','GUEST'].includes(p.role)
  function handle(event) {
    if (event.source !== parent || event.origin !== origin) return
    const {cmd, data, from} = event.data ?? {}
    switch (cmd) {
      case 'ME':
        if (!valid(data)) return
        room.me = data
        break
      case 'PARTICIPANT_LIST':
        if (!Array.isArray(data) || !data.every(valid)) return
        room.players = data
        break
      case 'DISPLAY_MODE':
        if (!['NORMAL','MINIMIZED'].includes(data)) return
        room.mode = data
        mute(data === 'MINIMIZED')
        break
      case 'READY':
        if (!live && room.me && room.mode) {
          live = true
          start(room)
        }
        return
      case 'MESSAGE':
        if (live && from !== room.me.id && room.players.some(p => p.id === from)
          && data && typeof data === 'object' && !Array.isArray(data))
          receive(from, data, room)
        return
      default: return
    }
    if (live) update(room, cmd)
  }
  win.addEventListener('message', handle)
  parent.postMessage({cmd:'READY'}, origin)
  return room
}

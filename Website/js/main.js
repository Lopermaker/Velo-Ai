const doc = document
const win = window
const storage = win.localStorage


const get = (id) => doc.getElementById(id)


const sbox = get('signupbox')
const lbox = get('loginbox')
const auth = get('auth')
const main = get('mainpage')
const msg = get('msg')
const loader = get('loader')
const chatlog = get('chatlog')
const input = get('ai-input')
const modal = get('settingsmodal')
const rmodal = get('renamemodal')
const dmodal = get('delmodal')
const loutmodal = get('logoutmodal')
const hlist = get('history-list')
const tempbtn = get('tempbtn')
const tabbtns = doc.querySelectorAll('.tab-btn')
const tabcontents = doc.querySelectorAll('.tab-content')
const personainput = get('ai-persona')

let sets = { t: 'default', img: '', personality: '' }
let chats = []
let active = null
let cid = null
let currentImg = null

const imgPreview = get('img-preview')
const previewImg = get('preview-img')


const showloader = (show, box) => {
  if (show) {
    loader.classList.remove('hide')
    box.appendChild(loader)
  } else {
    loader.classList.add('hide')
  }
}



const showmsg = (txt, color) => {
  msg.textContent = txt
  msg.style.color = color
  msg.style.background = color === 'red' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)'
}


const apply = (s) => {
  if (!s) return
  sets = s
  const theme = s.t === 'default' ? '' : s.t
  doc.body.className = theme
  doc.documentElement.className = theme
  const pfp = get('pfp-display')
  if (s.img) pfp.innerHTML = `<img src="${s.img}">`
  else pfp.innerHTML = '<i class="fa-solid fa-circle-user"></i>'
}


const render = () => {
  hlist.innerHTML = ''
  
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yesterday = today - 86400000
  const last7 = today - 86400000 * 7

  const groups = {
    'Today': [],
    'Yesterday': [],
    'Previous 7 Days': [],
    'Older': []
  }

  const sorted = [...chats].sort((a, b) => {
    const ta = a.ts || (parseInt(a.id) || 0)
    const tb = b.ts || (parseInt(b.id) || 0)
    return tb - ta
  })

  sorted.forEach(c => {
    const ts = c.ts || (parseInt(c.id) || 0)
    if (ts >= today) groups['Today'].push(c)
    else if (ts >= yesterday) groups['Yesterday'].push(c)
    else if (ts >= last7) groups['Previous 7 Days'].push(c)
    else groups['Older'].push(c)
  })

  Object.entries(groups).forEach(([name, list]) => {
    if (list.length === 0) return
    
    const head = doc.createElement('div')
    head.className = 'history-head'
    head.textContent = name
    hlist.appendChild(head)

    list.forEach(c => {
      const div = doc.createElement('div')
      div.className = `chat-item ${cid === c.id ? 'active' : ''} ${c.temp ? 'temp' : ''}`
      div.innerHTML = `
        <i class="${c.temp ? 'fa-solid fa-ghost' : 'fa-regular fa-message'}"></i>
        <span class="chat-name">${c.name}</span>
        <div class="chat-actions">
          ${c.temp ? '' : `<i class="fa-solid fa-pen-to-square edit-btn" data-id="${c.id}"></i>`}
          <i class="fa-solid fa-trash del-btn" data-id="${c.id}"></i>
        </div>
      `
      div.onclick = (e) => {
        if (e.target.classList.contains('edit-btn')) {
          active = c.id
          get('new-chat-name').value = c.name
          rmodal.classList.remove('hide')
          return
        }
        if (e.target.classList.contains('del-btn')) {
          active = c.id
          dmodal.classList.remove('hide')
          return
        }
        loadchat(c.id)
      }
      hlist.appendChild(div)
    })
  })
}


const loadchat = (id) => {
  const prev = chats.find(x => x.id === cid)
  if (prev && prev.temp && prev.id !== id) {
    chats = chats.filter(x => x.id !== prev.id)
    storage.removeItem('temp_chat')
  }

  cid = id
  const c = chats.find(x => x.id === id)
  chatlog.innerHTML = ''
  
  if (c && c.temp) {
    const banner = doc.createElement('div')
    banner.className = 'temp-banner'
    banner.innerHTML = '<i class="fa-solid fa-ghost"></i> This is a temporary chat. It will not be saved.'
    chatlog.appendChild(banner)
  }

  if (!c || c.msgs.length === 0) {
    const welcome = doc.createElement('div')
    welcome.className = 'welcome'
    welcome.innerHTML = '<h1>How can I help you today?</h1>'
    chatlog.appendChild(welcome)
  } else {
    c.msgs.forEach(m => addmsg(m.txt, m.type, false, m.img))
  }
  
  if (c && c.temp) storage.setItem('temp_chat', JSON.stringify(c))
  render()
}


const delchat = async (id) => {
  const c = chats.find(x => x.id === id)
  if (c && c.temp) {
    chats = chats.filter(x => x.id !== id)
    storage.removeItem('temp_chat')
    if (cid === id) {
      cid = null
      chatlog.innerHTML = '<div class="welcome"><h1>How can I help you today?</h1></div>'
    }
    render()
    return
  }
  const u = storage.getItem('session')
  const res = await api('/delete_chat', { u, id })
  if (res.success) {
    chats = chats.filter(c => c.id !== id)
    if (cid === id) {
      cid = null
      chatlog.innerHTML = '<div class="welcome"><h1>How can I help you today?</h1></div>'
    }
    render()
  }
}


const savechat = async () => {
  const u = storage.getItem('session')
  const c = chats.find(x => x.id === cid)
  if (u && c && !c.temp) {
    const status = get('save-status') || doc.createElement('div')
    if (!status.id) {
      status.id = 'save-status'
      status.style.cssText = 'position:fixed;bottom:10px;right:10px;font-size:12px;opacity:0.7;color:#fff;'
      doc.body.appendChild(status)
    }
    status.textContent = 'Saving...'
    
    const res = await api('/save_chat', { u, chat: c })
    if (res.success) {
      status.textContent = 'Saved'
      setTimeout(() => status.textContent = '', 2000)
    } else {
      status.textContent = 'Save failed'
      status.style.color = '#ef4444'
    }
  }
}


const enter = (u, s, c) => {
  auth.classList.add('hide')
  main.classList.remove('hide')
  get('displayuser').textContent = u
  storage.setItem('session', u)
  if (s) {
    apply(s)
    storage.setItem('sets', JSON.stringify(s))
  }
  if (c) {
    chats = c
    render()
  }
}


const toggle = (e, i) => {
  const field = get(i)
  if (field.type === 'password') {
    field.type = 'text'
    e.classList.replace('fa-eye', 'fa-eye-slash')
  } else {
    field.type = 'password'
    e.classList.replace('fa-eye-slash', 'fa-eye')
  }
}


get('eye1').onclick = (e) => toggle(e.target, 'pass')
get('eye2').onclick = (e) => toggle(e.target, 'lpass')


get('tologin').onclick = () => {
  sbox.classList.add('hide')
  lbox.classList.remove('hide')
  msg.textContent = ''
  msg.style.background = 'transparent'
}


get('tosignup').onclick = () => {
  lbox.classList.add('hide')
  sbox.classList.remove('hide')
  msg.textContent = ''
  msg.style.background = 'transparent'
}


const api = async (path, body) => {
  try {
    const host = win.location.hostname || '127.0.0.1'
    const url = `http://${host}:8001${path}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!res.ok) throw new Error('err')
    return await res.json()
  } catch (e) {
    // If hostname failed, try 127.0.0.1 as fallback
    if (win.location.hostname && win.location.hostname !== '127.0.0.1') {
      try {
        const res = await fetch(`http://127.0.0.1:8001${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        })
        if (res.ok) return await res.json()
      } catch (err) {}
    }
    return { success: false, error: 'connection failed' }
  }
}


get('signupbtn').onclick = async () => {
  const u = get('user').value.trim()
  const p = get('pass').value.trim()

  if (u.length < 3) return showmsg('short user', 'red')
  if (u.length > 10) return showmsg('username max 10 chars', 'red')
  if (p.length < 10) return showmsg('short pass', 'red')
  if (p.includes('_')) return showmsg('no underscores in pass', 'red')
  
  showloader(true, sbox)
  const res = await api('/signup', { u, p })
  showloader(false)
  
  if (res.success) enter(u, { t: 'default', img: '' }, [])
  else showmsg(res.error || 'exists', 'red')
}


get('loginbtn').onclick = async () => {
  const u = get('luser').value.trim()
  const p = get('lpass').value.trim()

  showloader(true, lbox)
  const res = await api('/login', { u, p })
  showloader(false)
  
  if (res.success) enter(u, res.s, res.chats)
  else showmsg(res.error || 'wrong', 'red')
}


get('logout').onclick = () => loutmodal.classList.remove('hide')

get('closelogout').onclick = () => loutmodal.classList.add('hide')
get('contlogout').onclick = () => loutmodal.classList.add('hide')

get('confirmlogout').onclick = () => {
  storage.removeItem('session')
  storage.removeItem('sets')
  win.location.reload()
}


tabbtns.forEach(btn => {
  btn.onclick = () => {
    tabbtns.forEach(b => b.classList.remove('active'))
    tabcontents.forEach(c => c.classList.add('hide'))
    btn.classList.add('active')
    get(`tab-${btn.dataset.tab}`).classList.remove('hide')
  }
})

get('opensettings').onclick = () => {
  modal.classList.remove('hide')
  doc.querySelectorAll('.theme-opt').forEach(o => {
    o.classList.toggle('active', o.dataset.theme === sets.t)
  })
  if (sets.img) get('pfp-preview').innerHTML = `<img src="${sets.img}">`
  else get('pfp-preview').innerHTML = '<i class="fa-solid fa-circle-user"></i>'
  personainput.value = sets.personality || ''
}


get('closesettings').onclick = () => {
  modal.classList.add('hide')
  apply(sets)
}


get('closerename').onclick = () => rmodal.classList.add('hide')
get('closedel').onclick = () => dmodal.classList.add('hide')
get('canceldel').onclick = () => dmodal.classList.add('hide')

get('confirmdel').onclick = () => {
  if (active) {
    delchat(active)
    dmodal.classList.add('hide')
  }
}

get('saverename').onclick = async () => {
  const name = get('new-chat-name').value.trim()
  if (!name) return
  const u = storage.getItem('session')
  const res = await api('/rename_chat', { u, id: active, name })
  if (res.success) {
    const c = chats.find(x => x.id === active)
    if (c) c.name = name
    render()
    rmodal.classList.add('hide')
  }
}


doc.querySelectorAll('.theme-opt').forEach(o => {
  o.onclick = () => {
    doc.querySelector('.theme-opt.active').classList.remove('active')
    o.classList.add('active')
    const t = o.dataset.theme
    doc.body.className = t === 'default' ? '' : t
    doc.documentElement.className = t === 'default' ? '' : t
  }
})


let newimg = ''
get('pfp-input').onchange = (e) => {
  const file = e.target.files[0]
  if (!file) return
  
  const reader = new FileReader()
  reader.onload = (ev) => {
    const img = new Image()
    img.onload = () => {
      if (img.width > 500 || img.height > 500) {
        alert(`Image too big! (${img.width}x${img.height}) Max: 500x500px`)
        e.target.value = ''
        return
      }
      newimg = ev.target.result
      get('pfp-preview').innerHTML = `<img src="${newimg}">`
      const label = doc.querySelector('.pfp-label')
      label.innerHTML = '<i class="fa-solid fa-check"></i> Done'
    }
    img.src = ev.target.result
  }
  reader.readAsDataURL(file)
}


get('savesettings').onclick = async () => {
  const u = storage.getItem('session')
  const s = {
    t: doc.querySelector('.theme-opt.active').dataset.theme,
    img: newimg || sets.img,
    personality: personainput.value.trim()
  }
  
  const res = await api('/save_settings', { u, s })
  if (res.success) {
    apply(s)
    storage.setItem('sets', JSON.stringify(s))
    modal.classList.add('hide')
    newimg = ''
    doc.querySelector('.pfp-label').innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Upload'
  } else {
    alert('Failed to save settings: ' + (res.error || 'unknown error'))
  }
}



const addtyping = () => {
  const welcome = chatlog.querySelector('.welcome')
  if (welcome) welcome.remove()
  const div = doc.createElement('div')
  div.className = 'msg-row ai typing'
  div.innerHTML = `
    <div class="icon"><div class="ai-icon-inner"><i class="fa-solid fa-bolt-lightning"></i></div></div>
    <div class="msg-content"><div class="dots"><span></span><span></span><span></span></div></div>
  `
  chatlog.appendChild(div)
  chatlog.scrollTop = chatlog.scrollHeight
  return div
}

const addmsg = async (txt, type, save = true, imgUrl = null) => {
  const welcome = chatlog.querySelector('.welcome')
  if (welcome) welcome.remove()
  const typing = chatlog.querySelector('.typing')
  if (typing) typing.remove()
  
  let icon_html = `<i class="fa-solid ${type === 'user' ? 'fa-user' : 'fa-bolt-lightning'}"></i>`
  if (type === 'user' && sets.img) {
    icon_html = `<img src="${sets.img}" class="chat-pfp">`
  } else if (type === 'assistant') {
    icon_html = `<div class="ai-icon-inner"><i class="fa-solid fa-bolt-lightning"></i></div>`
  }

  const row = doc.createElement('div')
  row.className = `msg-row ${type === 'user' ? 'user' : 'ai'}`
  const content = type === 'assistant' ? marked.parse(txt) : txt
  
  let edit_html = ''
  if (type === 'user') {
    edit_html = `<i class="fa-solid fa-pen msg-edit" title="Edit and Revert"></i>`
  }

  let img_html = ''
  if (imgUrl) {
    img_html = `<div class="msg-img"><img src="${imgUrl}" style="max-width: 300px; border-radius: 10px; margin-bottom: 10px;"></div>`
  }

  row.innerHTML = `
    ${type === 'user' ? edit_html : ''}
    <div class="icon">${icon_html}</div>
    <div class="msg-content">${img_html}${content}</div>
    ${type === 'assistant' ? edit_html : ''}
  `
  
  if (type === 'user') {
    row.querySelector('.msg-edit').onclick = () => revert(txt)
  }
  
  if (type === 'assistant') {
    row.querySelectorAll('pre').forEach(pre => {
      const code = pre.querySelector('code')
      const wrapper = doc.createElement('div')
      wrapper.className = 'code-scroll'
      wrapper.appendChild(code)
      pre.appendChild(wrapper)

      const btn = doc.createElement('button')
      btn.className = 'copy-btn'
      btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy'
      btn.onclick = () => {
        const text = code.innerText
        win.navigator.clipboard.writeText(text)
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!'
        btn.style.background = 'var(--primary)'
        btn.style.color = 'var(--bg)'
        setTimeout(() => {
          btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy'
          btn.style.background = ''
          btn.style.color = ''
        }, 2000)
      }
      pre.insertBefore(btn, wrapper)
    })
  }
  chatlog.appendChild(row)
  chatlog.scrollTop = chatlog.scrollHeight
  
  if (save && cid) {
    const c = chats.find(x => x.id === cid)
    if (c) {
      c.msgs.push({ txt, type, img: imgUrl })
      c.ts = Date.now()
      if (c.temp) {
        storage.setItem('temp_chat', JSON.stringify(c))
      } else {
        await savechat()
      }
      render()
    }
  }
}


const revert = async (txt) => {
  if (!cid) return
  const c = chats.find(x => x.id === cid)
  if (!c) return
  
  const idx = c.msgs.findIndex(m => m.txt === txt && m.type === 'user')
  if (idx === -1) return
  
  c.msgs = c.msgs.slice(0, idx)
  input.value = txt
  input.focus()
  
  chatlog.innerHTML = ''
  if (c.temp) {
    const banner = doc.createElement('div')
    banner.className = 'temp-banner'
    banner.innerHTML = '<i class="fa-solid fa-ghost"></i> This is a temporary chat. It will not be saved.'
    chatlog.appendChild(banner)
  }
  
  if (c.msgs.length === 0) {
    const welcome = doc.createElement('div')
    welcome.className = 'welcome'
    welcome.innerHTML = '<h1>How can I help you today?</h1>'
    chatlog.appendChild(welcome)
  } else {
    c.msgs.forEach(m => addmsg(m.txt, m.type, false, m.img))
  }
  
  if (c.temp) {
    storage.setItem('temp_chat', JSON.stringify(c))
  } else {
    await savechat()
  }
}


const send = async () => {
  const txt = input.value.trim()
  if (!txt && !currentImg) return
  
  input.value = ''
  input.style.height = 'auto'
  
  let isNew = false
  if (!cid) {
    isNew = true
    cid = Date.now().toString()
    const newChat = { id: cid, name: txt ? (txt.substring(0, 20) + '...') : 'Image Chat', msgs: [], ts: Date.now() }
    chats.unshift(newChat)
    render()
    const u = storage.getItem('session')
    if (u) api('/save_chat', { u, chat: newChat })
  }

  const userMsg = { txt, type: 'user' }
  if (currentImg) {
    userMsg.img = currentImg
    if (imgPreview) imgPreview.classList.add('hide')
  }

  addmsg(userMsg.txt, 'user', true, userMsg.img)
  
  const sentImg = currentImg
  currentImg = null
  if (previewImg) previewImg.src = ''
  
  const c = chats.find(x => x.id === cid)
  const history = c.msgs.map(m => ({ 
    type: m.type === 'user' ? 'user' : 'assistant', 
    txt: m.txt,
    img: m.img
  }))
  
  addtyping()
  
  const payload = { 
    msg: txt, 
    history, 
    gen_title: isNew && txt, 
    persona: sets.personality
  }
  
  if (sentImg) payload.image = sentImg

  const res = await api('/chat', payload)
  if (res.success) {
    addmsg(res.reply, 'assistant')
    if (isNew && res.title) {
      c.name = res.title
      render()
      const u = storage.getItem('session')
      if (u) api('/save_chat', { u, chat: c })
    }
  } else {
    addmsg('Sorry, I encountered an error. Please try again.', 'assistant')
  }
}


get('sendbtn').onclick = send
input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    send()
  }
}


get('newbtn').onclick = () => {
  const prev = chats.find(x => x.id === cid)
  if (prev && prev.temp) {
    chats = chats.filter(x => x.id !== prev.id)
    storage.removeItem('temp_chat')
  }
  cid = null
  chatlog.innerHTML = '<div class="welcome"><h1>How can I help you today?</h1></div>'
  render()
}


tempbtn.onclick = () => {
  const prev = chats.find(x => x.id === cid)
  if (prev && prev.temp) return
  
  const id = 'temp-' + Date.now()
  const c = { id, name: 'Temporary Chat', msgs: [], temp: true, ts: Date.now() }
  chats.unshift(c)
  loadchat(id)
}


const init = async () => {
  const sess = storage.getItem('session')
  if (sess) {
    auth.classList.add('hide')
    main.classList.remove('hide')
    showloader(true, main)
    const res = await api('/login', { u: sess, resume: true })
    showloader(false)
    if (res.success) {
      enter(sess, res.s, res.chats)
      
      const t = storage.getItem('temp_chat')
      if (t) {
        const tc = JSON.parse(t)
        chats.unshift(tc)
        loadchat(tc.id)
      } else if (res.chats && res.chats.length > 0) {
        loadchat(res.chats[0].id)
      }
    } else if (res.error === 'user not found') {
      storage.removeItem('session')
      main.classList.add('hide')
      auth.classList.remove('hide')
    } else {
      main.classList.add('hide')
      auth.classList.remove('hide')
      showmsg('Server connection failed. Please refresh.', 'red')
    }
  }
}

init()

(() => {
  const key = Symbol.for('ui-ruler.stop')
  if (globalThis[key]) return globalThis[key]()

  const host = document.createElement('div')
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important'
  const root = host.attachShadow({ mode: 'open' })
  document.documentElement.append(host)
  function add(parent, tag, text) {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    parent.append(node)
    return node
  }
  add(root, 'style', `
    *{box-sizing:border-box;font:13px/1.55 system-ui,sans-serif;color:#f8fafc}
    section{position:absolute;inset:0;overflow:hidden}
    aside,nav{position:absolute;background:#141c30fa;border:1px solid #ffffff28;border-radius:10px;box-shadow:0 4px 18px #10182e33}
    nav{position:fixed;display:flex;align-items:center;gap:.3em;padding:.4em;pointer-events:auto;max-width:calc(100vw - 20px);max-height:calc(100vh - 20px);overflow:auto;width:max-content;flex-wrap:wrap;user-select:none}
    nav>*{font-size:inherit;white-space:nowrap}
    nav button{padding:.38em .55em}
    nav strong{padding:0 .6em}
    nav .grip{cursor:grab;touch-action:none;color:#a9c2dd;letter-spacing:-.18em;padding:0 .5em;font-size:1.4em}
    nav .grip:active{cursor:grabbing}
    nav.compact>:not(.grip,.fold){display:none}
    strong{padding:0 9px;color:#73e9da;font-weight:650}
    button{background:none;border:none;padding:5px 8px;border-radius:6px;cursor:pointer}
    button:hover,button.active{background:#334766}
    aside{padding:10px 13px;white-space:pre-line;max-width:min(340px,95vw);overflow-wrap:anywhere;font:12px/1.7 Consolas,monospace}
    b{display:block;font-weight:650;color:#83e9df}
    i{position:absolute;white-space:nowrap;font:700 12px/17px "Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums;border-radius:4px;padding:0 4px}
    [hidden]{display:none}
  `)
  const layer = add(root, 'section')
  const nav = add(root, 'nav')
  const grip = add(nav,'span','⠿')
  grip.className = 'grip'
  const fold = add(nav,'button','‹')
  fold.className = 'fold'
  const minus = add(nav,'button','−')
  const reset = add(nav,'button','100%')
  const plus = add(nav,'button','+')
  const status = add(nav, 'strong')
  const controller = new AbortController()
  const blue = '#23354c', teal = '#00685c'
  const colors = {text:'#76328a', media:'#14589d', layout:'#5830a6', grid:'#154eaa'}
  let dimensions = true, spacing = true, layout = false
  const prefs = globalThis.chrome?.runtime?.id && globalThis.chrome?.storage?.local
  let chinese = globalThis[key.description+'.lang']==='zh'
  const t = (en,zh) => chinese?zh:en
  function language() {
    chinese = !chinese
    const lang = chinese?'zh':'en'
    globalThis[key.description+'.lang'] = lang
    if (prefs) prefs.set({lang})
    schedule()
  }
  function category(el) {
    if (el.matches('button,input,textarea,select,a,label,[role=button]')) return teal
    if (el.matches('svg,img,video,canvas,progress,meter')) return colors.media
    if (el.matches('h1,h2,h3,h4,h5,h6,p,span,small,em,b,strong,li,th,td')) return colors.text
    return blue
  }
  let hover, first, second, group, paused = false, frozen = false, frame
  let x = 0, y = 0
  let full = true, pageWidth, pageHeight
  nav.hidden = true
  function stop() {
    controller.abort()
    cancelAnimationFrame(frame)
    host.remove()
    delete globalThis[key]
  }
  globalThis[key] = stop

  const box = el => el.getBoundingClientRect()
  const round = n => +n.toFixed(2)
  const size = r => round(r.width) + ' × ' + round(r.height)
  const name = el => el.localName + (el.id ? '#' + el.id : Array.from(el.classList).slice(0,2).map(c => '.' + c).join(''))
  const clamp = (n,max) => Math.max(0,Math.min(n,max))
  function rect(left,top,width,height,css) {
    const node = add(layer,'div')
    node.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;${css}`
  }
  const pending = []
  const rows = new Map()
  function reserve(r,tag=false) {
    for (let i=Math.floor(r.top/32);i<=Math.floor(r.bottom/32);i++) {
      if (!rows.has(i)) rows.set(i,[])
      rows.get(i).push({r,tag})
    }
  }
  function protect(el,origin) {
    if (el.matches('input,textarea,select,video,img,svg,canvas,iframe,progress,meter')) {
      const b = box(el)
      reserve(new DOMRect(b.left-origin.left,b.top-origin.top,b.width,b.height))
      return
    }
    const range = document.createRange()
    for (const child of el.childNodes) {
      if (child.nodeType!==3 || !child.textContent.trim()) continue
      range.selectNodeContents(child)
      for (const b of range.getClientRects())
        reserve(new DOMRect(b.left-origin.left,b.top-origin.top,b.width,b.height))
    }
  }
  function label(cx,cy,text,color,owner) {
    const node = add(layer,'i',text)
    if (innerWidth<640) {
      if (!/Flex|Grid/.test(text)) node.textContent = text.replaceAll(' ','')
      node.style.cssText = 'font-size:11px;padding:0 2px'
    }
    node.style.background = color
    node.style.color = '#fff'
    node.style.boxShadow = '0 0 0 1px #ffffffea,0 1px 3px #0f172a40'
    pending.push({node,cx,cy,color,owner})
  }
  function placeLabels() {
    // Give short measurement lines first choice. Read all font metrics before writing.
    pending.sort((a,b)=>Number(!b.owner)-Number(!a.owner) ||
      (a.owner?.width||0)-(b.owner?.width||0))
    const widths = pending.map(item=>item.node.offsetWidth)
    pending.forEach(({node,cx,cy,color,owner},index)=>{
      const w = widths[index], h = 17
      const x = clamp(cx-w/2,(full?pageWidth:innerWidth)-w)
      const y = clamp(cy-h/2,(full?pageHeight:innerHeight)-h)
      let best,score = Infinity
      function tryAt(left,top) {
        if (left<0 || top<0 || left+w>(full?pageWidth:innerWidth) ||
            top+h>(full?pageHeight:innerHeight)) return
        const delta = Math.hypot(left-x,top-y)
        if (delta>=score) return
        let ink = 0
        for (let i=Math.floor((top-2)/32);i<=Math.floor((top+h+2)/32);i++) {
          for (const {r,tag} of rows.get(i)||[]) {
            const dx = Math.min(left+w,r.right)-Math.max(left,r.left)
            const dy = Math.min(top+h,r.bottom)-Math.max(top,r.top)
            if (dx<=-2 || dy<=-2) continue
            if (tag) return
            ink += Math.max(0,dx+1)*Math.max(0,dy+1)
          }
        }
        const cost = delta+ink*1.5
        if (cost<score) {
          score = cost
          best = new DOMRect(left,top,w,h)
        }
      }
      tryAt(x,y)
      for (let step=1;step<=6 && score>0;step++) {
        for (const sign of [-1,1]) {
          tryAt(x+sign*step*12,y)
          for (const dx of [0,-w/2,w/2])
            tryAt(x+dx,y+sign*step*19)
        }
      }
      // Dense tables need more than the usual eight directions.
      if (score>100) {
        for (let dy=-114;dy<=114;dy+=19)
          for (let dx=-120;dx<=120;dx+=10) tryAt(x+dx,y+dy)
      }
      if (!best) {
        const width = full?pageWidth:innerWidth
        for (let dy=0;dy<=285 && !best;dy+=19)
          for (let left=0;left+w<=width;left+=w+3) {
            tryAt(left,y-dy)
            tryAt(left,y+dy)
          }
      }
      if (!best) best = new DOMRect(x,y,w,h)
      reserve(best,true)
      node.style.left = best.x+'px'
      node.style.top = best.y+'px'
      const tx = best.x+w/2, ty = best.y+h/2
      const ax = owner?Math.max(owner.left,Math.min(owner.right,tx)):cx
      const ay = owner?Math.max(owner.top,Math.min(owner.bottom,ty)):cy
      const length = Math.hypot(tx-ax,ty-ay)
      if (length>13) rect(ax,ay,length,1,'z-index:0;opacity:.65;background:'+color+
        ';transform-origin:left;transform:rotate('+Math.atan2(ty-ay,tx-ax)+'rad)')
      node.style.zIndex = 1
    })
    pending.length = 0
    rows.clear()
  }
  function outline(r,color,caption=true) {
    rect(r.left,r.top,r.width,r.height,'outline:1px solid '+color+';background:'+color+'0a')
    if (caption) label(r.left+r.width/2,r.top>=20?r.top-11:r.top+10,size(r),color)
  }
  function distance(a,b,fixed,horizontal) {
    const stroke = horizontal?"#ac331e":"#805000"
    if (b-a < 0.01) return
    if (horizontal) {
      rect(a,fixed,b-a,1,'background:'+stroke)
      for (const p of [a,b]) rect(p,fixed-4,1,9,'background:'+stroke)
    } else {
      rect(fixed,a,1,b-a,'background:'+stroke)
      for (const p of [a,b]) rect(fixed-4,p,9,1,'background:'+stroke)
    }
    const mid = (a+b)/2
    label(horizontal?mid:fixed+21,horizontal?fixed-11:mid,String(round(b-a)),stroke)
  }
  const axes = [['left','right','top','bottom'],['top','bottom','left','right']]
  function compare(a,b) {
    for (const [lo,hi,start,end] of axes) {
      const fixed = (Math.max(a[start],b[start])+Math.min(a[end],b[end]))/2
      const draw = (l,h) => distance(l,h,fixed,lo==='left')
      if (a[hi]<=b[lo]) draw(a[hi],b[lo])
      else if (b[hi]<=a[lo]) draw(b[hi],a[lo])
      else if ((a[lo]-b[lo])*(a[hi]-b[hi])<=0) {
        draw(Math.min(a[lo],b[lo]),Math.max(a[lo],b[lo]))
        draw(Math.min(a[hi],b[hi]),Math.max(a[hi],b[hi]))
      }
    }
  }
  // Find the closest facing edge in each direction with a shared projection.
  function neighbors(r,others,parent,forwardOnly=false) {
    for (const [lo,hi,start,end] of axes) {
      for (const sign of forwardOnly?[1]:[-1,1]) {
        const near = sign===1?hi:lo, far = sign===1?lo:hi
        let target = parent?.[near], fixed = (r[start]+r[end])/2
        for (const s of others) {
          const from = Math.max(s[start],r[start]), to = Math.min(s[end],r[end])
          if (to<=from || (s[far]-r[near])*sign<0) continue
          if (target===undefined || (s[far]-target)*sign<0) {
            target = s[far]
            fixed = (from+to)/2
          }
        }
        if (target!==undefined && (target-r[near])*sign>0)
          distance(Math.min(target,r[near]),Math.max(target,r[near]),fixed,lo==='left')
      }
    }
  }
  function children(el) {
    const result = []
    for (const child of el.children) {
      if (child===host) continue
      const r = box(child)
      if (r.width && r.height && r.right>0 && r.bottom>0 && r.left<innerWidth && r.top<innerHeight && getComputedStyle(child).visibility==='visible') result.push(r)
    }
    return result
  }
  function details(el,r,other) {
    const s = getComputedStyle(el)
    const panel = add(layer,'aside')
    add(panel,'b',name(el).slice(0,80)+'  ·  '+size(r)+' px')
    const sides = prop => ['Top','Right','Bottom','Left'].map(side=>s[prop+side]).join('  ')
    const lines = [
      t('Position  ','位置  ')+round(r.x)+', '+round(r.y)+'    '+s.display,
      t('Padding  ','内边距  ')+sides('padding'),
      t('Margin  ','外边距  ')+sides('margin'),
      t('Gap  ','间隔  ')+s.gap+t('    Radius  ','    圆角  ')+s.borderRadius,
      t('Font  ','字体  ')+s.fontSize+' / '+s.lineHeight+' · '+s.fontWeight,
      t('Text  ','文字  ')+s.color, t('Background  ','背景  ')+s.backgroundColor
    ]
    if (other) {
      const b = box(other)
      const gap = (lo,hi) => round(Math.max(0,r[lo]-b[hi],b[lo]-r[hi]))
      lines.push(t('Compare  ','对比  ')+name(other).slice(0,36)+'  '+size(b),
        t('Horizontal ','水平间隔 ')+gap('left','right')+t(' px   Vertical ',' px   垂直间隔 ')+gap('top','bottom')+' px')
    }
    panel.append(lines.join('\n'))
    panel.style.top = '10px'
    panel.style[r.left+r.width/2>innerWidth/2?'left':'right'] = '10px'
  }
  function drawPage() {
    // Measure in document coordinates so full-page captures include offscreen rows.
    const doc = document.documentElement
    pageWidth = doc.scrollWidth
    pageHeight = doc.scrollHeight
    const origin = box(host)
    const unique = new Map()
    const groups = []
    function scan(parent, siblings, clip) {
      for (const el of parent.children) {
        if (el===host) continue
        const s = getComputedStyle(el)
        if (s.display==='none' || s.opacity==='0') continue
        const b = box(el)
        const r = new DOMRect(b.left-origin.left,b.top-origin.top,b.width,b.height)
        let next = siblings
        if (r.width && r.height && s.visibility==='visible' &&
            r.right>clip.left && r.left<clip.right && r.bottom>clip.top && r.top<clip.bottom) {
          r.ink = category(el)
          if (layout && /flex|grid/.test(s.display)) {
            const grid = s.display.includes('grid')
            const tracks = value => value==='none'?'auto':value.split(' ').filter(v=>v.endsWith('px')).length || 'auto'
            const mode = grid?'Grid '+tracks(s.gridTemplateColumns)+'×'+tracks(s.gridTemplateRows):
              'Flex '+s.flexDirection+(s.flexWrap==='nowrap'?'':' '+s.flexWrap)
            r.layout = mode+(s.gap==='normal'?'':' · gap '+s.gap)
            r.tint = grid?colors.grid:colors.layout
          }
          const id = [r.x,r.y,r.width,r.height].join()
          if (!unique.get(id)?.layout) unique.set(id,r)
          protect(el,origin)
          siblings.push(r)
          next = []
          groups.push(next)
        }
        if (el.localName==='svg') continue
        const bounds = {...clip}
        if (s.display!=='contents' && s.overflowX!=='visible') {
          bounds.left = Math.max(clip.left,r.left)
          bounds.right = Math.min(clip.right,r.right)
        }
        if (s.display!=='contents' && s.overflowY!=='visible') {
          bounds.top = Math.max(clip.top,r.top)
          bounds.bottom = Math.min(clip.bottom,r.bottom)
        }
        scan(el,next,bounds)
        if (el.shadowRoot) scan(el.shadowRoot,next,bounds)
      }
    }
    const top = []
    groups.push(top)
    scan(document.body,top,{left:0,top:0,right:pageWidth,bottom:pageHeight})
    layer.style.width = pageWidth+'px'
    layer.style.height = pageHeight+'px'
    for (const r of unique.values()) {
      if (r.layout) {
        rect(r.left,r.top,r.width,r.height,'outline:2px dashed '+r.tint)
        label(r.left+Math.min(r.width/2,r.layout.length*3+6),r.top+9,r.layout,r.tint,r)
      } else if (dimensions) rect(r.left,r.top,r.width,r.height,'outline:1px solid '+r.ink+'99')
      if (!dimensions) continue
      const caption = size(r)
      const half = caption.length*3.3+5
      const narrow = r.width<2*half+60
      label(narrow?r.left+r.width/2:r.right-half,
        r.top>=17?r.top-8.5:r.top+9,caption,r.ink,r)
    }
    if (spacing) for (const siblings of groups) {
      if (siblings.length>1)
        for (const r of siblings) neighbors(r,siblings,null,true)
    }
  }
  function draw() {
    render()
    placeLabels()
  }
  function render() {
    grip.title = t('Drag to move','拖动菜单')
    fold.title = t('Collapse / expand','收起或展开')
    minus.title = t('Zoom out','缩小菜单')
    plus.title = t('Zoom in','放大菜单')
    reset.title = t('Reset size and position','重置大小和位置')
    frame = 0
    layer.replaceChildren()
    layer.style.cssText = ''
    host.style.setProperty('position',full?'absolute':'fixed','important')
    for (const [btn,title] of captions) btn.textContent = title()
    for (const [btn,on] of [[dimBtn,dimensions],[gapBtn,spacing],[layoutBtn,layout]]) {
      btn.className = full && on?'active':''
      btn.setAttribute('aria-pressed',String(full && on))
    }
    fullBtn.className = full?'active':''
    if (full) {
      status.textContent = t('Page · px','全页 · px')
      pauseBtn.textContent = t('Pause P','暂停 P')
      groupBtn.className = ''
      drawPage()
      return
    }
    if (!first?.isConnected) first = null
    if (!second?.isConnected) second = null
    if (!group?.isConnected) group = null
    const el = group || first || hover
    status.textContent = paused?t('Paused','已暂停'):group?t('Children · px','子元素 · px'):second?t('Pinned','已固定'):first?t('Select another','再点选一个'):t('Inspect','点选元素')
    groupBtn.className = group?'active':''
    pauseBtn.textContent = paused?t('Resume P','继续 P'):t('Pause P','暂停 P')
    if (paused || !el?.isConnected) return
    const r = box(el)
    if (group) {
      const all = children(el)
      const visible = all.slice(0,100)
      status.textContent = visible.length ? visible.length+'/'+all.length+' · px' : t('No visible children','无可见子元素')
      outline(r,teal,false)
      for (const child of visible) outline(child,blue,false)
      for (const child of visible) {
        label(child.left+child.width/2,child.top>=20 && child.top-r.top<1 ? child.top-10 : child.top+9,size(child),blue)
        neighbors(child,all,null,true)
      }
      return
    }
    const other = second || (first && hover!==first && hover?.isConnected ? hover : null)
    outline(r,blue)
    if (other) {
      const b = box(other)
      outline(b,teal)
      compare(r,b)
    } else if (el.parentElement) {
      neighbors(r,children(el.parentElement),box(el.parentElement))
    }
    details(el,r,other)
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function clear() {
    full = nav.hidden = frozen = false
    group = first = second = hover = null
    paused = false
    schedule()
  }
  function toggleFull() {
    const enable = !full
    clear()
    full = nav.hidden = enable
  }
  function toggleGroup() {
    if (group) return clear()
    group = first || hover
    schedule()
  }
  function freeze() {
    if (full) {
      nav.hidden = !nav.hidden
      return
    }
    if (paused) return
    if (!frozen && frame) {
      cancelAnimationFrame(frame)
      draw()
    }
    nav.hidden = frozen = !frozen
    schedule()
  }
  function pause() {
    if (full) clear()
    paused = !paused
    schedule()
  }
  function parent() {
    const target = (group || first || hover)?.parentElement
    if (!target) return
    if (group) group = target
    else {
      first = hover = target
      second = null
    }
    schedule()
  }
  function layerToggle(which) {
    if (!full) {
      clear()
      full = true
    }
    if (which==='d') dimensions = !dimensions
    if (which==='s') spacing = !spacing
    if (which==='l') layout = !layout
    if (!layout && !spacing && !dimensions) nav.hidden = false
    schedule()
  }
  const actions = {e:language,d:()=>layerToggle('d'),s:()=>layerToggle('s'),l:()=>layerToggle('l'),a:toggleFull,u:parent,g:toggleGroup,c:clear,p:pause,h:freeze,escape:stop}
  let position = null, scale = 100, drag
  function placeMenu() {
    if (nav.hidden) return
    const r = box(nav)
    const width = document.documentElement.clientWidth
    const height = document.documentElement.clientHeight
    nav.style.left = clamp(position?.x ?? (width-r.width)/2,width-r.width)+'px'
    nav.style.top = clamp(position?.y ?? height-r.height-12,height-r.height)+'px'
  }
  function saveMenu() {
    if (prefs) prefs.set({menu:{position,scale}})
  }
  function resizeMenu(value) {
    scale = Math.max(70,Math.min(150,value))
    nav.style.fontSize = 13*scale/100+'px'
    reset.textContent = scale+'%'
    placeMenu()
  }
  grip.onpointerdown = e=>{
    if (e.button!==0) return
    const r = box(nav)
    drag = {dx:e.clientX-r.left,dy:e.clientY-r.top}
    grip.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  grip.onpointermove = e=>{
    if (!drag || !grip.hasPointerCapture(e.pointerId)) return
    position = {x:e.clientX-drag.dx,y:e.clientY-drag.dy}
    placeMenu()
  }
  grip.onlostpointercapture = ()=>{
    drag = null
    saveMenu()
  }
  fold.onclick = ()=>{
    fold.textContent = nav.classList.toggle('compact')?'›':'‹'
    placeMenu()
  }
  minus.onclick = ()=>{resizeMenu(scale-10);saveMenu()}
  plus.onclick = ()=>{resizeMenu(scale+10);saveMenu()}
  reset.onclick = ()=>{position=null;resizeMenu(100);saveMenu()}
  const menuObserver = new ResizeObserver(placeMenu)
  menuObserver.observe(nav)
  listen('resize',placeMenu)
  controller.signal.addEventListener('abort',()=>menuObserver.disconnect())
  const captions = []
  function button(title,action) {
    const btn = add(nav,'button')
    captions.push([btn,title])
    btn.onclick = action
    return btn
  }
  const fullBtn = button(()=>t('Page A','全页 A'),toggleFull)
  const dimBtn = button(()=>t('Sizes D','尺寸 D'),actions.d)
  const gapBtn = button(()=>t('Gaps S','间距 S'),actions.s)
  const layoutBtn = button(()=>t('Layout L','布局 L'),actions.l)
  button(()=>t('Parent U','父级 U'),parent)
  const groupBtn = button(()=>t('Children G','子元素 G'),toggleGroup)
  button(()=>t('Clear C','清空 C'),clear)
  const pauseBtn = button(()=>t('Pause P','暂停 P'),pause)
  button(()=>t('Capture H','截图 H'),freeze)
  button(()=>t('中文 E','EN E'),language)
  button(()=>t('Exit Esc','退出 Esc'),stop)
  function listen(type,fn) {
    window.addEventListener(type,fn,{capture:true,signal:controller.signal})
  }
  listen('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    const k = e.key.toLowerCase()
    if (frozen && k!=='escape' && k!=='h') return
    if (!Object.hasOwn(actions,k) || (paused && k!=='escape' && k!=='p')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat) actions[k]()
  })
  function pick() {
    let target = document.elementFromPoint(x,y)
    while (target?.shadowRoot) {
      const inner = target.shadowRoot.elementFromPoint(x,y)
      if (!inner || inner===target) break
      target = inner
    }
    if (target!==host) hover = target
  }
  listen('pointermove',e=>{
    if (full || paused || frozen || group || second || e.target===host) return
    x=e.clientX
    y=e.clientY
    const previous = hover
    pick()
    if (previous!==hover) schedule()
  })
  for (const type of ['pointerdown','mousedown','pointerup','mouseup','click','dblclick']) {
    listen(type,e=>{
      if (paused || e.target===host || e.button!==0) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (type!=='click' || frozen) return
      if (full) clear()
      x=e.clientX
      y=e.clientY
      pick()
      if (first && !second && !group && hover!==first) second = hover
      else {
        first = hover
        second = group = null
      }
      schedule()
    })
  }
  function refresh() {
    if (paused) return
    if (!frozen && !first && !group && hover) pick()
    schedule()
  }
  listen('resize',refresh)
  listen('scroll',refresh)
  const observer = new ResizeObserver(refresh)
  observer.observe(document.documentElement)
  const changes = new MutationObserver(()=>{
    if (full) schedule()
  })
  changes.observe(document.body,{childList:true,subtree:true,characterData:true})
  controller.signal.addEventListener('abort',()=>{
    observer.disconnect()
    changes.disconnect()
  })
  draw()
  if (prefs) prefs.get(['lang','menu']).then(({lang,menu})=>{
    if (menu && host.isConnected) {
      position = menu.position
      resizeMenu(menu.scale)
    }
    if (host.isConnected && lang && chinese!==(lang==='zh')) {
      chinese = lang==='zh'
      schedule()
    }
  })
})()

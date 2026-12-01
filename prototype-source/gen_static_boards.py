import json, sys
OUT = sys.argv[1]
BG="#F6F5F2"; INK="#1F1F1D"; MUTED="#5E5C57"; LINE="#D8D6D0"; ACC="#1F6F8B"; ACC_BG="#DDEBF0"; ACC_INK="#14485C"; GRAY="#E7E5DF"; EDGE="#8A8780"

P = {
 "user":'<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6 8-6s7.2 1.8 8 6"/>',
 "plus":'<path d="M12 5v14M5 12h14"/>',
 "share":'<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4M12 2v14"/>',
 "search":'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
 "list":'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
 "users":'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .6 3.2 2.3 3.5 5.2"/>',
 "bell":'<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
 "down":'<path d="M6 9l6 6 6-6"/>',
 "right":'<path d="M9 6l6 6-6 6"/>',
 "back":'<path d="M15 6l-6 6 6 6"/>',
 "close":'<path d="M6 6l12 12M18 6L6 18"/>',
 "check":'<path d="M5 12.5l4.5 4.5L19 7"/>',
 "note":'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
 "link":'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
 "lock":'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 "clock":'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 "gift":'<rect x="3" y="8" width="18" height="4"/><path d="M5 12v8h14v-8M12 8v12M12 8H8a2.5 2.5 0 1 1 0-5c2 0 4 2 4 5zM12 8h4a2.5 2.5 0 1 0 0-5c-2 0-4 2-4 5z"/>',
 "image":'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 9"/>',
 "calendar":'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 "copy":'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
}
def ic(n, s=22):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">{P[n]}</svg>'

def ibtn(n, label):
    return f'<button type="button" aria-label="{label}" style="width:44px;height:44px;border:0;background:transparent;color:{INK};display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer">{ic(n)}</button>'

def btn(text, kind="primary", icon=None, full=True, h=48):
    if kind=="primary": st=f"background:{ACC};color:#fff;border:1px solid {ACC}"
    elif kind=="ink": st=f"background:{INK};color:#fff;border:1px solid {INK}"
    elif kind=="ghost": st=f"background:transparent;color:{INK};border:1px solid {EDGE}"
    else: st=f"background:transparent;color:{ACC_INK};border:0;text-decoration:underline"
    w = "width:100%;" if full else "padding:0 16px;"
    i = ic(icon,18) if icon else ""
    return f'<button type="button" style="{w}height:{h}px;border-radius:12px;{st};font:inherit;font-weight:600;font-size:15px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer">{i}{text}</button>'

def chip(text, kind="gray", icon=None):
    bg,fg = (GRAY,INK) if kind=="gray" else (ACC_BG,ACC_INK)
    i = ic(icon,14) if icon else ""
    return f'<div style="display:inline-flex;align-self:flex-start;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:{bg};color:{fg};font-size:12px;font-weight:600;line-height:16px">{i}{text}</div>'

def notechip(text):
    return f'<div style="display:inline-flex;align-self:flex-start;align-items:center;gap:6px;padding:4px 10px;border-radius:8px;background:#F1EFE9;border:1px solid {LINE};color:{INK};font-size:12px;line-height:16px">{ic("note",14)}{text}</div>'

def thumb(s=64):
    return f'<div style="width:{s}px;height:{s}px;flex:none;border-radius:8px;background:{GRAY};display:flex;align-items:center;justify-content:center;color:#6B6963">{ic("image",24)}</div>'

def card(name, store, price, note=None, status=None, action=None):
    parts = f'<div style="font-weight:600;font-size:15px;line-height:20px">{name}</div><div style="font-size:13px;line-height:18px;color:{MUTED}">{store} · {price}</div>'
    if note: parts += notechip(note)
    if status: parts += status
    if action: parts += f'<div style="margin-top:4px">{action}</div>'
    return f'<div style="display:flex;gap:12px;padding:12px;background:#fff;border:1px solid {LINE};border-radius:12px;align-items:flex-start">{thumb()}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">{parts}</div></div>'

def sec(title, count, open_=True):
    return f'<div style="display:flex;justify-content:space-between;align-items:center;height:40px;color:{MUTED}"><div style="font-weight:700;font-size:12px;letter-spacing:.06em;text-transform:uppercase">{title} · {count}</div>{ic("down" if open_ else "right",18)}</div>'

def chips(labels, active=0, add=True):
    out=""
    for i,l in enumerate(labels):
        st = f"background:{INK};color:#fff;border:1px solid {INK}" if i==active else f"background:transparent;color:{INK};border:1px solid {EDGE}"
        out += f'<button type="button" style="height:40px;padding:0 16px;border-radius:999px;{st};font:inherit;font-size:14px;font-weight:600;flex:none;cursor:pointer">{l}</button>'
    if add: out += f'<button type="button" style="height:40px;padding:0 14px;border-radius:999px;background:transparent;color:{MUTED};border:1px dashed {EDGE};font:inherit;font-size:14px;font-weight:600;flex:none;display:flex;align-items:center;gap:4px;cursor:pointer">{ic("plus",16)}Sección</button>'
    return f'<div style="display:flex;gap:8px;overflow:hidden;padding:0 16px">{out}</div>'

def tabbar(active, badge=False):
    items=[("list","Mi lista"),("users","Amigos"),("bell","Avisos"),("user","Perfil")]
    out=""
    for k,l in items:
        on = (k==active)
        b = f'<span style="position:absolute;top:6px;left:calc(50% + 6px);min-width:18px;height:18px;border-radius:9px;background:{ACC};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px">1</span>' if (badge and k=="bell") else ""
        out += f'<button type="button" style="position:relative;flex:1;height:64px;border:0;border-top:3px solid {ACC if on else "transparent"};background:transparent;color:{INK if on else MUTED};font:inherit;font-size:12px;font-weight:{700 if on else 500};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer">{ic(k,22)}{l}{b}</button>'
    return f'<div style="display:flex;background:#fff;border-top:1px solid {LINE};flex:none">{out}</div>'

def field(label, value, h=48, helper=None, ph=False):
    col = "#6B6963" if ph else INK
    hp = f'<span style="font-size:12px;font-weight:400;color:{MUTED};line-height:16px">{helper}</span>' if helper else ""
    return f'<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">{label}<input readonly value="{value}" style="height:{h}px;box-sizing:border-box;width:100%;border:1px solid {EDGE};border-radius:10px;background:#fff;padding:0 14px;font:inherit;font-size:15px;font-weight:400;color:{col}">{hp}</label>'

def selectf(label, value):
    return f'<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">{label}<button type="button" style="height:48px;width:100%;box-sizing:border-box;border:1px solid {EDGE};border-radius:10px;background:#fff;padding:0 14px;font:inherit;font-size:15px;font-weight:400;color:{INK};display:flex;align-items:center;justify-content:space-between;cursor:pointer">{value}{ic("down",18)}</button></label>'

def check(label, sub=None, on=True):
    s = f'<span style="color:{MUTED};font-weight:400"> · {sub}</span>' if sub else ""
    return f'<label style="display:flex;align-items:center;gap:12px;min-height:44px;font-size:15px"><input type="checkbox" {"checked" if on else ""} style="width:20px;height:20px;margin:0;accent-color:{ACC}"><span>{label}{s}</span></label>'

def avatar(letter):
    return f'<div style="width:44px;height:44px;flex:none;border-radius:50%;background:{GRAY};display:flex;align-items:center;justify-content:center;font-weight:700;color:{INK}">{letter}</div>'

def root(inner, extra=""):
    return f'<div style="width:390px;height:844px;box-sizing:border-box;background:{BG};color:{INK};font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;overflow:hidden;position:relative;{extra}">{inner}</div>'

def appbar(title, left=None, right=None, big=False):
    l = left or ""
    r = right or ""
    t = f'<h1 style="margin:0;font-size:{28 if big else 18}px;line-height:{34 if big else 24}px;font-weight:700;flex:1;min-width:0">{title}</h1>'
    pad = "8px 8px 8px 16px" if (big and not left) else "8px"
    return f'<div style="display:flex;align-items:center;gap:4px;padding:{pad};min-height:56px;flex:none">{l}{t}{r}</div>'

def body(inner, gap=16):
    return f'<div style="flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:{gap}px">{inner}</div>'

def pad(inner, gap=12, p="0 16px"):
    return f'<div style="display:flex;flex-direction:column;gap:{gap}px;padding:{p}">{inner}</div>'

# ---------- screens ----------
def s_main():
    ropa = card("Remera básica de algodón","mercadolibre.com.ar","$24.900",note="Talle M, color negro") + card("Zapatillas urbanas blancas","tienda-ejemplo.com.ar","$89.900",note="Talle 42")
    hogar = card("Taza de cerámica artesanal","tienda-ejemplo.com.ar","$9.500",status=chip("Regalado","acc","gift")) + card("Lámpara de escritorio","mercadolibre.com.ar","$31.200")
    inner = appbar("Mi lista", right=ibtn("share","Compartir con un link"), big=True)
    inner += body(chips(["Todo","Ropa","Hogar","Hobby"]) + pad(sec("Ropa",2)+ropa+sec("Hogar",2)+hogar+sec("Hobby",4,False), gap=8))
    inner += tabbar("list")
    fab = f'<button type="button" style="position:absolute;right:16px;bottom:80px;height:52px;padding:0 20px;border-radius:26px;border:0;background:{ACC};color:#fff;font:inherit;font-weight:700;font-size:15px;display:flex;align-items:center;gap:8px;cursor:pointer">{ic("plus",20)}Agregar</button>'
    return root(inner+fab)

def s_add():
    inner = appbar("Agregar producto", left=ibtn("close","Cerrar"))
    prev = f'<div style="display:flex;gap:12px;padding:12px;background:#fff;border:1px solid {LINE};border-radius:12px;align-items:center">{thumb(72)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><div style="font-weight:600;font-size:15px;line-height:20px">Remera básica de algodón</div><div style="font-size:13px;color:{MUTED}">mercadolibre.com.ar · $24.900</div>{chip("Datos encontrados","acc","check")}</div></div>'
    form = field("Link del producto","https://www.mercadolibre.com.ar/remera-basica-algodon") + prev
    form += f'<div style="display:flex;justify-content:flex-start">{btn("¿No trajo los datos? Cargalos a mano","link",full=False,h=44)}</div>'
    form += selectf("Sección","Ropa")
    form += field("Nota (opcional)","Talle M, color negro",helper="Pensada para talle, color o modelo. Evitá datos personales.")
    foot = f'<div style="padding:12px 16px 20px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Guardar en mi lista")}</div>'
    return root(inner + body(pad(form, gap=14), 0) + foot)

def s_link(cal=False):
    f = field("Ocasión","Cumpleaños")
    f += f'<div style="display:flex;flex-direction:column;gap:6px"><div style="font-size:13px;font-weight:600">Vence el</div><div style="height:48px;box-sizing:border-box;border:1px solid {EDGE};border-radius:10px;background:#fff;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:15px">Vie 20 nov 2026{ic("calendar",18)}</div>{cal_html() if cal else ""}<span style="font-size:12px;color:{MUTED};line-height:16px">Podés elegir hasta 90 días desde hoy.</span></div>'
    f += f'<div style="display:flex;flex-direction:column"><div style="font-size:13px;font-weight:600;margin-bottom:2px">Qué se comparte</div>{check("Ropa","2 ítems")}{check("Hogar","2 ítems",False)}{check("Hobby","4 ítems")}{check("Mostrar mis notas","talle, color")}</div>'
    f += f'<div style="display:flex;gap:10px;padding:12px;border:1px dashed {EDGE};border-radius:10px;font-size:13px;line-height:18px;color:{MUTED}">{ic("lock",18)}<div style="display:flex;flex-direction:column;gap:6px"><div>El link vence el 20 nov. Quien lo tenga ve la lista sin cuenta; para marcar un regalo necesita una.</div><div>Lo que se tome desde este link figura como “Tomado” para los demás. A vos no te llega ningún aviso: tu lista se actualiza cuando el link vence o lo anulás, o antes si se toman todos los artículos (ahí te avisamos una sola vez).</div></div></div>'
    act = f'<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:#fff;border:1px solid {LINE};border-radius:12px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">Navidad</div><div style="font-size:12px;color:{MUTED}">Vence el 26 dic</div></div>{ibtn("copy","Copiar link")}<button type="button" style="height:44px;padding:0 8px;border:0;background:transparent;color:{ACC_INK};font:inherit;font-size:13px;font-weight:600;text-decoration:underline;cursor:pointer">Anular</button></div>'
    f += f'<div style="display:flex;flex-direction:column;gap:6px"><div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED}">Links activos · 1</div>{act}</div>'
    foot = f'<div style="padding:12px 16px 20px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Crear link","primary","link")}</div>'
    return root(appbar("Compartir con un link", left=ibtn("back","Volver")) + body(pad(f, gap=14),0) + foot)

def cal_html():
    hdr = f'<div style="display:flex;align-items:center;justify-content:space-between">{ibtn("back","Mes anterior")}<div style="font-weight:700;font-size:15px">Noviembre 2026</div>{ibtn("right","Mes siguiente")}</div>'
    days = '<div style="display:flex;font-size:12px;font-weight:600;color:'+MUTED+';text-align:center">'+"".join(f'<div style="flex:1">{d}</div>' for d in "LMMJVSD")+'</div>'
    rows=""
    n=1
    cells=[None]*6+list(range(1,31))   # 1 nov 2026 es domingo
    while len(cells)%7: cells.append(None)
    for i in range(0,len(cells),7):
        r=""
        for c in cells[i:i+7]:
            if c is None: r+='<div style="flex:1"></div>'; continue
            dis = c<6; sel = c==20
            st = f"background:{ACC};color:#fff;border:1px solid {ACC};font-weight:700" if sel else f"background:transparent;color:{'#8A8780' if dis else INK};border:1px solid {EDGE if c==5 else 'transparent'}"
            r+=f'<div style="flex:1;padding:1px"><button type="button" {"disabled" if dis else ""} style="width:100%;height:44px;border-radius:10px;font:inherit;font-size:15px;{st}">{c}</button></div>'
        rows+=f'<div style="display:flex">{r}</div>'
    return f'<div style="background:#fff;border:1px solid {LINE};border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:4px">{hdr}{days}{rows}</div>'

def s_linkdate(): return s_link(cal=True)

def newsec_form(title, cta):
    return f'<div style="padding:12px;background:#fff;border:1px solid {LINE};border-radius:12px;display:flex;flex-direction:column;gap:10px">{field(title,"Libros")}<div style="display:flex;gap:8px">{btn(cta,"primary",full=True,h=44)}{btn("Cancelar","ghost",full=True,h=44)}</div></div>'

def s_newsec_list():
    ropa = card("Remera básica de algodón","mercadolibre.com.ar","$24.900",note="Talle M, color negro") + card("Zapatillas urbanas blancas","tienda-ejemplo.com.ar","$89.900",note="Talle 42")
    inner = appbar("Mi lista", right=ibtn("share","Compartir con un link"), big=True)
    inner += body(chips(["Todo","Ropa","Hogar","Hobby"]) + f'<div style="padding:8px 16px 0">{newsec_form("Nueva sección","Crear sección")}</div>' + pad(sec("Ropa",2)+ropa, gap=8))
    inner += tabbar("list")
    return root(inner)

def s_secmenu(newform=False):
    inner = appbar("Agregar producto", left=ibtn("close","Cerrar"))
    opt = lambda t,on: f'<div style="height:48px;padding:0 14px;border-bottom:1px solid {LINE};display:flex;align-items:center;justify-content:space-between;font-size:15px;background:{"#F1EFE9" if on else "#fff"}">{t}{ic("check",18) if on else ""}</div>'
    menu = f'<div style="background:#fff;border:1px solid {EDGE};border-radius:12px;overflow:hidden">{opt("Ropa",True)}{opt("Hogar",False)}{opt("Hobby",False)}<div style="height:48px;padding:0 14px;display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:{ACC_INK}">{ic("plus",18)}Nueva sección</div></div>'
    form = field("Link del producto","https://www.mercadolibre.com.ar/remera-basica-algodon")
    form += f'<div style="display:flex;flex-direction:column;gap:6px"><div style="font-size:13px;font-weight:600">Sección</div><div style="height:48px;box-sizing:border-box;border:1px solid {EDGE};border-radius:10px;background:#fff;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:15px">Ropa{ic("down",18)}</div>{menu}</div>'
    return root(inner + body(pad(form, gap=14), 0))

def s_public():
    banner = f'<div style="display:flex;align-items:center;gap:10px;padding:10px 16px;background:{ACC_BG};color:{ACC_INK};font-size:13px;font-weight:600;flex:none">{ic("clock",18)}Link temporal · vence el 14 nov</div>'
    head = f'<div style="padding:12px 16px 4px;flex:none"><h1 style="margin:0;font-size:24px;line-height:30px;font-weight:700">Cumpleaños de @vos</h1><div style="font-size:13px;color:{MUTED};margin-top:4px">Solo lectura</div></div>'
    dis = f'<button type="button" disabled style="width:100%;height:44px;border-radius:10px;border:1px solid {LINE};background:transparent;color:#6B6963;font:inherit;font-weight:600;font-size:14px">Lo voy a comprar</button>'
    items = sec("Ropa",2) + card("Remera básica de algodón","mercadolibre.com.ar","$24.900",note="Talle M, color negro",action=dis) + card("Zapatillas urbanas blancas","tienda-ejemplo.com.ar","$89.900",note="Talle 42",status=chip("Tomado","gray","check"))
    foot = f'<div style="padding:12px 16px 20px;background:#fff;border-top:1px solid {LINE};display:flex;flex-direction:column;gap:10px;flex:none"><div style="font-size:13px;line-height:18px;color:{MUTED}">Para marcar un regalo, entrá o creá tu cuenta.</div>{btn("Entrar o crear cuenta")}</div>'
    return root(banner + head + body(chips(["Ropa","Hobby"],0,False)+pad(items,gap=8)) + foot)

def s_friends():
    res = f'<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#fff;border:1px solid {LINE};border-radius:12px">{avatar("L")}<div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px">@lucia</div><div style="font-size:12px;color:{MUTED}">Solo ves el usuario hasta que acepte</div></div>{btn("Solicitar","ghost",full=False,h=44)}</div>'
    req = f'<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#fff;border:1px solid {LINE};border-radius:12px">{avatar("M")}<div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px">@mati</div><div style="font-size:12px;color:{MUTED}">Quiere ser tu amigo</div></div>{btn("Aceptar","primary",full=False,h=44)}{ibtn("close","Rechazar solicitud de @mati")}</div>'
    def fr(l,u,n): return f'<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#fff;border:1px solid {LINE};border-radius:12px">{avatar(l)}<div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px">{u}</div><div style="font-size:12px;color:{MUTED}">{n} ítems</div></div>{ic("right",18)}</div>'
    h = lambda t: f'<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED};padding-top:4px">{t}</div>'
    search = f'<label style="display:flex;align-items:center;gap:10px;height:48px;box-sizing:border-box;border:1px solid {EDGE};border-radius:10px;background:#fff;padding:0 14px;color:{MUTED}">{ic("search",20)}<input readonly value="@lucia" aria-label="Buscar por usuario" style="flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:15px;color:{INK}"></label>'
    inner = appbar("Amigos", big=True) + body(pad(search + res + h("Solicitudes · 1") + req + h("Amigos · 3") + fr("S","@sofi",6) + fr("J","@juli",3) + fr("P","@pablo",8), gap=10)) + tabbar("users")
    return root(inner)

def friend_inner(with_tab=True, mine_state=True):
    btn_buy = btn("Lo voy a comprar","ghost",h=44)
    btn_done = btn("Ya lo compré","primary",h=44)
    items = sec("Ropa",3)
    items += card("Buzo canguro gris","tienda-ejemplo.com.ar","$42.000",note="Talle S",action=btn_buy)
    items += card("Mochila urbana","mercadolibre.com.ar","$38.500",status=chip("Tomado por vos","acc","check"),action=btn_done)
    items += card("Gorra de lana","tienda-ejemplo.com.ar","$12.300",note="Color mostaza",status=chip("Tomado","gray","check"))
    inner = appbar("@sofi", left=ibtn("back","Volver")) + body(chips(["Todo","Ropa","Hogar","Hobby"],0,False)+pad(items,gap=8))
    if with_tab: inner += tabbar("users")
    return inner

def s_friend():
    return root(friend_inner())

def s_confirm():
    inner = friend_inner(with_tab=False)
    dim = f'<div style="position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(31,31,29,.55)"></div>'
    mini = f'<div style="display:flex;gap:12px;align-items:center;padding:10px;background:{BG};border:1px solid {LINE};border-radius:12px">{thumb(48)}<div style="font-weight:600;font-size:15px">Buzo canguro gris</div></div>'
    sheet = f'<div style="position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:20px 20px 0 0;padding:12px 20px 24px;display:flex;flex-direction:column;gap:14px"><div style="width:40px;height:4px;border-radius:2px;background:{LINE};align-self:center"></div><h2 style="margin:0;font-size:20px;line-height:26px;font-weight:700">¿Ya lo compraste?</h2>{mini}'
    sheet += f'<div style="display:flex;flex-direction:column;gap:6px">{btn("Ya lo compré","primary","gift")}<div style="font-size:12px;line-height:16px;color:{MUTED}">Le avisamos que alguien le regaló esto. No decimos quién.</div></div>'
    sheet += f'<div style="display:flex;flex-direction:column;gap:6px">{btn("Solo lo reservo","ghost")}<div style="font-size:12px;line-height:16px;color:{MUTED}">Queda como “Tomado” para los demás. No se avisa todavía.</div></div>'
    sheet += f'<div style="display:flex;justify-content:center">{btn("Cancelar","link",full=False,h=44)}</div></div>'
    return root(inner + dim + sheet)

def s_avisos():
    def n(icon, title, sub, unread=False, action=None):
        dot = f'<div style="width:10px;height:10px;flex:none;border-radius:50%;background:{ACC};margin-top:6px"></div>' if unread else '<div style="width:10px;flex:none"></div>'
        a = f'<div style="margin-top:6px">{action}</div>' if action else ""
        return f'<div style="display:flex;gap:10px;align-items:flex-start;padding:14px 12px;background:#fff;border:1px solid {LINE};border-radius:12px">{dot}<div style="width:36px;height:36px;flex:none;border-radius:50%;background:{ACC_BG if unread else GRAY};color:{ACC_INK if unread else INK};display:flex;align-items:center;justify-content:center">{ic(icon,18)}</div><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px;line-height:20px">{title}</div><div style="font-size:12px;color:{MUTED};margin-top:2px">{sub}</div>{a}</div></div>'
    items = n("gift","Alguien te regaló “Remera básica de algodón”","Hace 5 min",True,btn("Ver en mi lista","ghost",full=False,h=44))
    items += n("gift","Alguien te regaló “Taza de cerámica artesanal”","Ayer")
    items += n("users","@mati aceptó tu solicitud","Hace 2 días")
    items += n("clock","Tu link “Navidad” vence en 3 días","Hace 3 días",False,btn("Renovar","ghost",full=False,h=44))
    inner = appbar("Avisos", big=True) + body(pad(items, gap=10)) + tabbar("bell", badge=True)
    return root(inner)


def s_perfil():
    intro = f'<div style="display:flex;gap:10px;padding:12px;border:1px dashed {EDGE};border-radius:10px;font-size:13px;line-height:18px;color:{MUTED}">{ic("lock",18)}<div>Todo es opcional. Solo lo ven tus amigos; nunca quien abre un link temporal.</div></div>'
    h = lambda t: f'<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED}">{t}</div>'
    bd = f'<div style="display:flex;gap:8px;align-items:flex-end"><div style="width:96px;flex:none">{field("Día","18")}</div><div style="flex:1;min-width:0">{selectf("Mes","Marzo")}</div></div><span style="font-size:12px;color:{MUTED};line-height:16px;margin-top:-6px">No pedimos el año.</span>'
    def rowx(l,v,ph=False): return f'<div style="display:flex;gap:4px;align-items:flex-end"><div style="flex:1;min-width:0">{field(l,v,ph=ph)}</div>{ibtn("close","Quitar "+l)}</div>'
    rm = rowx("Talle de campera","",True)
    add = f'<button type="button" style="height:48px;border-radius:12px;border:1px dashed {EDGE};background:transparent;color:{MUTED};font:inherit;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer">{ic("plus",18)}Agregar dato</button>'
    f = intro + h("Cumpleaños") + bd + h("Datos para regalar") + rowx("Talle de remera","M") + rowx("Talle de pantalón","",True) + rowx("Talle de zapatillas","42") + rowx("Altura","",True) + rowx("Colores favoritos","",True) + rm + add
    foot = f'<div style="padding:12px 16px 12px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Guardar perfil")}</div>'
    return root(appbar("Mi perfil", big=True) + body(pad(f, gap=14),0) + foot + tabbar("user"))

def s_perfil_quitar():
    intro = f'<div style="display:flex;gap:10px;padding:12px;border:1px dashed {EDGE};border-radius:10px;font-size:13px;line-height:18px;color:{MUTED}">{ic("lock",18)}<div>Todo es opcional. Solo lo ven tus amigos; nunca quien abre un link temporal.</div></div>'
    h = lambda t: f'<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED}">{t}</div>'
    def rowx(l,v,ph=False): return f'<div style="display:flex;gap:4px;align-items:flex-end"><div style="flex:1;min-width:0">{field(l,v,ph=ph)}</div>{ibtn("close","Quitar "+l)}</div>'
    conf = f'<div style="padding:12px;background:#fff;border:1px solid {EDGE};border-radius:12px;display:flex;flex-direction:column;gap:10px"><div style="font-weight:600;font-size:15px;line-height:20px">¿Quitar “Talle de zapatillas”?</div><div style="font-size:13px;line-height:18px;color:{MUTED}">Se borra también lo que escribiste (“42”).</div><div style="display:flex;gap:8px">{btn("Quitar","ink",full=True,h=44)}{btn("Cancelar","ghost",full=True,h=44)}</div></div>'
    f = intro + h("Datos para regalar") + rowx("Talle de remera","M") + rowx("Talle de pantalón","",True) + conf + rowx("Altura","",True) + rowx("Colores favoritos","",True)
    foot = f'<div style="padding:12px 16px 12px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Guardar perfil")}</div>'
    return root(appbar("Mi perfil", big=True) + body(pad(f, gap=14),0) + foot + tabbar("user"))

def s_perfil_agregar():
    intro = f'<div style="display:flex;gap:10px;padding:12px;border:1px dashed {EDGE};border-radius:10px;font-size:13px;line-height:18px;color:{MUTED}">{ic("lock",18)}<div>Todo es opcional. Solo lo ven tus amigos; nunca quien abre un link temporal.</div></div>'
    h = lambda t: f'<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED}">{t}</div>'
    def rowx(l,v,ph=False): return f'<div style="display:flex;gap:4px;align-items:flex-end"><div style="flex:1;min-width:0">{field(l,v,ph=ph)}</div>{ibtn("close","Quitar "+l)}</div>'
    form = f'<div style="padding:12px;background:#fff;border:1px solid {LINE};border-radius:12px;display:flex;flex-direction:column;gap:10px">{field("Nombre del dato","Altura")}<div style="font-size:13px;line-height:18px;color:#9B2C2C;font-weight:600">Ya tenés un dato con ese nombre.</div><div style="display:flex;gap:8px">{btn("Agregar","primary",full=True,h=44)}{btn("Cancelar","ghost",full=True,h=44)}</div></div>'
    f = intro + h("Datos para regalar") + rowx("Talle de remera","M") + rowx("Talle de pantalón","",True) + rowx("Altura","",True) + form
    foot = f'<div style="padding:12px 16px 12px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Guardar perfil")}</div>'
    return root(appbar("Mi perfil", big=True) + body(pad(f, gap=14),0) + foot + tabbar("user"))

def s_fperfil():
    bday = f'<div style="display:flex;align-items:center;gap:12px;padding:12px;background:#fff;border:1px solid {LINE};border-radius:12px"><div style="width:44px;height:44px;flex:none;border-radius:50%;background:{ACC_BG};color:{ACC_INK};display:flex;align-items:center;justify-content:center">{ic("calendar",22)}</div><div style="flex:1;min-width:0"><div style="font-size:12px;color:{MUTED}">Cumpleaños</div><div style="font-weight:600;font-size:15px">12 de julio</div></div></div>'
    cal = btn("Agregar al calendario","primary","down")
    hp = f'<span style="font-size:12px;color:{MUTED};line-height:16px;margin-top:-6px">Descarga un evento que se repite todos los años y se abre en tu app de calendario.</span>'
    h = f'<div style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:{MUTED}">Datos para regalar</div>'
    row = lambda l,v: f'<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:6px 14px;border-bottom:1px solid {LINE};font-size:15px"><span style="color:{MUTED};font-size:13px">{l}</span><span style="font-weight:600;text-align:right">{v}</span></div>'
    rows = f'<div style="display:flex;flex-direction:column;background:#fff;border:1px solid {LINE};border-radius:12px">{row("Talle de remera","S")}{row("Talle de pantalón","38")}{row("Talle de zapatillas","37")}{row("Colores favoritos","Mostaza, verde")}</div>'
    return root(appbar("Datos de @sofi", left=ibtn("back","Volver")) + body(pad(bday+cal+hp+h+rows, gap=14),0) + tabbar("users"))

def s_edit(confirm=False):
    taken = f'<div style="display:flex;gap:10px;padding:12px;border:1px dashed {EDGE};border-radius:10px;font-size:13px;line-height:18px;color:{MUTED}">{ic("clock",18)}<div>Alguien ya tomó este producto. Si cambiás el link o el producto, quien lo tomó no se entera.</div></div>'
    form = taken + field("Link del producto","https://www.tienda-ejemplo.com.ar/zapatillas-urbanas",helper="El precio se actualiza desde el link.") + field("Nombre","Zapatillas urbanas blancas") + selectf("Sección","Ropa") + field("Nota (opcional)","Talle 42",helper="Pensada para talle, color o modelo. Evitá datos personales.")
    if confirm:
        form += f'<div style="padding:12px;background:#fff;border:1px solid {EDGE};border-radius:12px;display:flex;flex-direction:column;gap:10px"><div style="font-weight:600;font-size:15px;line-height:20px">¿Eliminar “Zapatillas urbanas blancas”?</div><div style="font-size:13px;line-height:18px;color:{MUTED}">Se saca de tu lista y de los links que la comparten.</div><div style="display:flex;gap:8px"><button type="button" style="flex:1;height:44px;border-radius:10px;border:1px solid #9B2C2C;background:#9B2C2C;color:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer">Eliminar</button>{btn("Cancelar","ghost",full=True,h=44)}</div></div>'
    else:
        form += '<button type="button" style="height:48px;border-radius:12px;border:1px solid #9B2C2C;background:transparent;color:#9B2C2C;font:inherit;font-size:15px;font-weight:600;cursor:pointer">Eliminar producto</button>'
    foot = f'<div style="padding:12px 16px 20px;background:{BG};border-top:1px solid {LINE};flex:none">{btn("Guardar cambios")}</div>'
    return root(appbar("Editar producto", left=ibtn("close","Cerrar")) + body(pad(form, gap=14),0) + foot)

def s_edit_confirm(): return s_edit(True)

boards = [
 ("Main.dc.html","1 · Mi lista","Mi lista",s_main),
 ("AgregarProducto.dc.html","2 · Agregar producto","Agregar producto",s_add),
 ("LinkTemporal.dc.html","3 · Link temporal","Compartir con un link",s_link),
 ("LinkPublico.dc.html","4 · Lo que ve quien abre el link","Lista compartida por link",s_public),
 ("Amigos.dc.html","5 · Amigos y solicitudes","Amigos",s_friends),
 ("ListaAmigo.dc.html","6 · Lista de un amigo","Lista de un amigo",s_friend),
 ("ConfirmarCompra.dc.html","7 · Confirmar compra","Confirmar compra",s_confirm),
 ("Avisos.dc.html","8 · Aviso anónimo","Avisos",s_avisos),
 ("NuevaSeccionLista.dc.html","1b · Nueva sección desde Mi lista","Nueva sección",s_newsec_list),
 ("SeccionMenu.dc.html","2b · Sección: menú desplegable","Sección: menú",s_secmenu),
 ("LinkFecha.dc.html","3b · Elegir fecha de vencimiento","Elegir fecha",s_linkdate),
 ("Perfil.dc.html","10 · Mi perfil","Mi perfil",s_perfil),
 ("PerfilAmigo.dc.html","11 · Datos de un amigo y calendario","Datos de un amigo",s_fperfil),
 ("PerfilAgregar.dc.html","10b · Agregar dato: validación","Agregar dato",s_perfil_agregar),
 ("PerfilQuitar.dc.html","10c · Quitar dato: confirmación","Quitar dato",s_perfil_quitar),
 ("EditarProducto.dc.html","2c · Editar producto","Editar producto",s_edit),
 ("EliminarProducto.dc.html","2d · Eliminar producto: confirmación","Eliminar producto",s_edit_confirm),
]
def page(title, html):
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<style>
body{{margin:0}}
button{{font-family:inherit}}
</style>
</helmet>
{html}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":844}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
xs=[0,470,940,1410]
bd={}; order=[]
for i,(fn,bt,t,f) in enumerate(boards):
    x = xs[i%4] if i<11 else xs[min(i-11,3)]; y = 0 if i<4 else (1240 if i<8 else (2560 if i<11 else 3880))
    bd[fn]={"x":x,"y":y,"w":390,"h":844,"title":bt}
    order.append(fn)
    open(f"{OUT}/{fn}","w",encoding="utf-8").write(page(t,f()))
notes={
 "t1":{"x":0,"y":-300,"text":"Flujo A · Armar y compartir mi lista","kind":"title1","maxW":1800},
 "t2":{"x":0,"y":1000,"text":"Flujos B y C · Regalar y recibir","kind":"title1","maxW":1800},
 "s1":{"x":-460,"y":0,"w":380,"size":"s","fill":"blue","text":"Flujo A\n1 Mi lista → “Agregar” → 2 Agregar producto → vuelve a 1 con el ítem en su sección.\n1 → Compartir → 3 Link temporal → 4 es lo que ve quien abre el link: solo lectura, sin cuenta."},
 "s2":{"x":-460,"y":1240,"w":380,"size":"s","fill":"blue","text":"Flujo B · Regalar\n5 Amigos → aceptar solicitud → 6 Lista del amigo → “Lo voy a comprar” → ítem “Tomado” para los demás.\n6 → “Ya lo compré” → 7 Confirmar.\n\nFlujo C · Recibir\n7 → 8 Aviso anónimo “Alguien te regaló…” → “Ver en mi lista” → 1 con el ítem “Regalado”."},
}
bd["EditarProducto.dc.html"].update(x=1410,y=2560)
bd["EliminarProducto.dc.html"].update(x=1880,y=2560)
bd["Prototipo.dc.html"]={"x":1880,"y":0,"w":390,"h":844,"title":"9 · Prototipo clickeable","is_interactive":True}
order.append("Prototipo.dc.html")
notes["t3"]={"x":0,"y":2260,"text":"Variantes · Secciones y fecha del link","kind":"title1","maxW":1800}
notes["s3"]={"x":-460,"y":2560,"w":380,"size":"s","fill":"blue","text":"Cambios\n1b “+ Sección” abre un campo para crear la sección en el momento.\n2b En Agregar producto, Sección es un desplegable con “Nueva sección” al final.\n2c Tocar una card de Mi lista abre Editar producto (link, nombre, sección, nota); 2d confirma antes de eliminar.\n3b La fecha de vencimiento se elige en un calendario (hasta 90 días)."}
notes["p1"]={"x":1880,"y":880,"w":390,"size":"s","fill":"green","text":"Prototipo\nTocá Play. Probá: Compartir → elegir fecha → Crear link → Ver como otra persona → Entrar → Lo voy a comprar (sin aviso al dueño). Después volvé y tocá “Simular vencimiento” o “Anular link”: la lista se actualiza. Si tomás todos los artículos, el link termina y llega un aviso. También: Agregar → Sección → Nueva sección. Perfil (pestaña) → completar datos; Amigos → @sofi → Datos → Agregar al calendario."}
notes["t4"]={"x":0,"y":3580,"text":"Perfil · Datos para regalar y cumpleaños","kind":"title1","maxW":1800}
notes["s4"]={"x":-460,"y":3880,"w":380,"size":"s","fill":"blue","text":"Perfil\n10 Mi perfil (cada dato tiene su X; 10b agregar con validación; 10c confirmar al quitar): cumpleaños (día y mes) y datos opcionales con placeholders; “Agregar dato” suma uno propio. Lo ven solo los amigos.\n11 En la lista de un amigo → “Datos para regalar y cumpleaños” → “Agregar al calendario” descarga un .ics anual."}
canvas={"v":3,"createdOnFiles":{"v":1,"at":"2026-10-31T15:40:00Z"},"title":"Wireframes Wishlist social","launch":{"view":"canvas"},"pages":[],"boards":bd,"order":order,"notes":notes,"designSystems":[]}
open(f"{OUT}/canvas.json","w",encoding="utf-8").write(json.dumps(canvas,ensure_ascii=False,indent=1))

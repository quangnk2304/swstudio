# iOS mockup kit

You write ONE frame (one screen in one state) as ONE `<div class="phone">…</div>` element. A stylesheet already defines every class below; colours, fonts and corner radii come from the project's design tokens, so never hard-code them.
Use ONLY these classes. Inline `style` is allowed only for: margin-top, width/height of a single element, position of map pins (`left`/`top` %), `text-align`. Never set position:absolute/fixed yourself, never add <style>, <script> or <html>/<body>.

## Screen skeleton (children of .phone, in this order)
```html
<div class="phone">                      <!-- add class "dark" for dark mode -->
  <div class="statusbar"></div>          <!-- always first; filled automatically -->
  <div class="nav">…</div>               <!-- optional: small nav bar -->
  <div class="large-title">Khám phá</div><!-- optional -->
  <div class="content">…</div>           <!-- required: everything scrollable; overflow is clipped, so keep it short -->
  <div class="bottom-bar">…</div>        <!-- optional: sticky actions -->
  <nav class="tabbar">…</nav>           <!-- OR --> <div class="home-indicator"></div>
</div>
```
- Last child is EITHER the tab bar (it includes the home indicator) OR `<div class="home-indicator"></div>`. Never both.
- Tab bar: same tabs on every screen that has one, the current one with class `on`:
```html
<nav class="tabbar"><div class="tab on"><svg class="ic lg"><use href="#i-compass"/></svg>Khám phá</div><div class="tab"><svg class="ic lg"><use href="#i-calendar"/></svg>Đặt chỗ</div></nav>
```
- `.content` stacks children vertically with 16px gaps. Add class `flush` to remove side padding (for hero images).

## Icons
`<svg class="ic"><use href="#i-NAME"/></svg>`; sizes: add `sm`, `lg` or `xl`.
Names: home compass calendar heart person search back chevron share close check star pin clock wifi plug quiet moon bell globe lock cup directions plus flashlight camera. Never use emoji as icons.

## Navigation
```html
<div class="nav"><span class="nav-btn"><svg class="ic"><use href="#i-back"/></svg>Quay lại</span><span class="nav-title">Tiêu đề</span><span class="nav-btn">Sửa</span></div>
<div class="round-btn"><svg class="ic sm"><use href="#i-share"/></svg></div>
```

## Text
`.title2` 22 bold · `.headline` 17 semibold · `.body` 17 · `.subhead` 15 · `.footnote` 13 grey · `.caption` 12 grey · `.muted` grey · `.section-header` grouped-list header

## Inputs
```html
<div class="search"><svg class="ic sm"><use href="#i-search"/></svg>Tìm quán…</div>
<div class="chips"><span class="chip on"><svg class="ic sm"><use href="#i-quiet"/></svg>Yên tĩnh</span><span class="chip">Wifi</span></div>
<div class="segmented"><div class="seg on">Tổng quan</div><div class="seg">Thực đơn</div><div class="seg">Đánh giá</div></div>
<div class="toggle on"></div>   <!-- or "toggle" for off -->
<div class="stepper"><span>−</span><b>2</b><span>+</span></div>
```

## Buttons
```html
<button class="btn btn-primary">Giữ bàn</button>      <!-- full width in flex rows -->
<button class="btn btn-secondary"><svg class="ic sm"><use href="#i-calendar"/></svg>Thêm vào Lịch</button>
<button class="btn btn-destructive">Huỷ giữ bàn</button>
<button class="btn btn-primary btn-small">Tìm quán</button>   <!-- compact pill -->
```
Put two buttons side by side with `<div style="display:flex;gap:12px">…</div>`.

## Lists (grouped inset)
```html
<div class="section-header">Thông tin</div>
<div class="list">
  <div class="row"><div class="row-icon" style="background:#FF9500"><svg class="ic sm"><use href="#i-bell"/></svg></div><div class="row-main"><div class="row-title">Thông báo</div></div><div class="toggle on"></div></div>
  <div class="row"><div class="row-main"><div class="row-title">Ngôn ngữ</div></div><span class="row-value">Tiếng Việt</span><svg class="ic sm chev"><use href="#i-chevron"/></svg></div>
  <div class="row"><div class="thumb media alt1"></div><div class="row-main"><div class="row-title">Cà Phê Sách</div><div class="row-sub">Bàn B7 · 11:00 · 2 người</div></div><span class="badge success">Đang giữ</span></div>
  <div class="row destructive"><div class="row-main"><div class="row-title">Đăng xuất</div></div></div>
</div>
```
Swipe action (row slid left showing red action) — use inside `.list`:
```html
<div class="swipe-row"><div class="row">…</div><div class="swipe-action">Huỷ</div></div>
```

## Cards, media, badges
```html
<div class="card"><div class="media alt2" style="height:120px"><span class="badge">Còn 5 bàn</span></div>
  <div class="card-body"><div class="headline">Cà Phê Sách</div><div class="footnote">250 m · ★ 4.8 · Mở đến 23h</div></div></div>
<span class="badge success">Còn bàn</span> <span class="badge danger">Hết bàn</span> <span class="badge accent">Mới</span>
```
Media colours: `media`, `media alt1`, `media alt2`, `media alt3` (gradient photo placeholders).

## Map
```html
<div class="map"><div class="me" style="left:45%;top:55%"></div>
  <div class="pin" style="left:25%;top:30%"><b>Còn 5</b></div><div class="pin full" style="left:75%;top:40%"><b>Hết</b></div></div>
```

## Detail hero (first item in `.content flush`; it slides under the status bar)
```html
<div class="hero media"><div class="hero-nav"><div class="round-btn"><svg class="ic sm"><use href="#i-back"/></svg></div><div><div class="round-btn">…share…</div><div class="round-btn">…heart…</div></div></div></div>
<div class="amenities"><div class="amenity"><i><svg class="ic"><use href="#i-quiet"/></svg></i>Yên tĩnh</div>…</div>
```

## Time slots, dates, table plan
```html
<div class="dates"><div class="date">T2<b>10</b></div><div class="date on">T3<b>11</b></div>…</div>
<div class="grid4"><div class="slot">07:00</div><div class="slot taken">08:00</div><div class="slot selected">11:00</div>…</div>
<div class="grid5"><div class="table">B1</div><div class="table taken">B2</div><div class="table selected">B7</div>…</div>
<div class="legend"><span><i style="background:#34C75940"></i>Trống</span><span><i style="background:var(--fill)"></i>Đã có người</span><span><i style="background:var(--tint)"></i>Đang chọn</span></div>
```

## Bottom sheet (over a dimmed screen)
Write the normal screen underneath first, then as the LAST child of `.phone` (after tabbar/home-indicator):
```html
<div class="sheet-overlay"><div class="sheet">
  <div class="grabber"></div>
  <div class="sheet-header"><div class="title2">Chọn giờ</div><div class="close-btn"><svg class="ic sm"><use href="#i-close"/></svg></div></div>
  … content …
  <button class="btn btn-primary" style="flex:none">Giữ bàn 15 phút</button>
</div></div>
```
The sheet is at most 78% of the screen height: keep its content compact.

## States
```html
<div class="empty"><svg class="ic xl empty-icon"><use href="#i-calendar"/></svg><div class="headline">Chưa có đặt chỗ nào</div><div class="footnote">Mô tả ngắn.</div><button class="btn btn-primary btn-small">Tìm quán</button></div>
<div class="skeleton" style="height:120px"></div>
<div class="success-mark"><svg class="ic lg"><use href="#i-check"/></svg></div>
<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" stroke="var(--fill)" stroke-width="6" fill="none"/><circle cx="50" cy="50" r="45" stroke="var(--tint)" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="283" stroke-dashoffset="50"/></svg><div class="ring-text"><b>12:34</b><span class="footnote">còn lại</span></div></div>
<div class="avatar">MT</div>
```
(stroke-dashoffset = 283 × elapsed fraction; 12:34 left of 15:00 → 47.)

## Lock screen with Live Activity
```html
<div class="phone lock">
  <div class="statusbar"></div>
  <div class="lock-date">Thứ Hai, 14 tháng 6</div><div class="lock-time">9:41</div>
  <div class="live-activity">
    <div class="la-row"><div><div class="caption" style="color:#fff9">CàPhê Ghế</div><div class="headline">Cà Phê Sách · Bàn B7</div></div><div class="la-timer">12:34</div></div>
    <div class="progress"><i style="width:84%"></i></div>
  </div>
  <div class="lock-bottom"><span><svg class="ic"><use href="#i-flashlight"/></svg></span><span><svg class="ic"><use href="#i-camera"/></svg></span></div>
  <div class="home-indicator"></div>
</div>
```

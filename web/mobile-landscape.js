// 竖屏视觉横屏（CSS rotate 90°）配套的坐标工具。
// 界面被旋转后，getBoundingClientRect() 返回的是旋转后的轴对齐包围盒：
//   rect.width  = 元素本地「高度」，rect.height = 元素本地「宽度」
// 所有把指针/手势坐标换算到元素本地坐标的地方，都必须走这里，否则差 90°。

const MQ = '(max-width:900px) and (orientation:portrait)';

export function isRotated() {
    return typeof document !== 'undefined' && document.documentElement.classList.contains('rot90');
}

export function watchRotation(fn) {
    const mq = matchMedia(MQ);
    const handler = () => fn(isRotated());
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
}

// 指针事件 → 元素本地归一化坐标 [0..1]
export function localPoint(el, clientX, clientY) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return [.5, .5];
    const X = clientX - r.left, Y = clientY - r.top;
    if (!isRotated()) return [X / r.width, Y / r.height];
    // 顺时针 90°：本地 x ← 视口 Y，本地 y ← 视口宽度 - X
    return [Y / r.height, 1 - X / r.width];
}

// 指针事件 → 元素本地像素坐标（含本地宽高），用于摇杆这类需要中心偏移的场景
export function localRect(el, clientX, clientY) {
    const r = el.getBoundingClientRect();
    const X = clientX - r.left, Y = clientY - r.top;
    if (!isRotated()) return {x: X, y: Y, w: r.width, h: r.height};
    return {x: Y, y: r.width - X, w: r.height, h: r.width};
}

// 手势归一化坐标：(cx, cy) 为拇指食指中点在摄像头画面中的位置
// 旋转后要把「手在世界里的移动方向」映射成「屏幕上看到的方向」
export function rotateHand(x, y) {
    return isRotated() ? [y, 1 - x] : [x, y];
}

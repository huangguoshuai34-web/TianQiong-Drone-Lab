// Shared teaching layout. Dimensions are approximate metres, independent of real exams.
export const TRAINING_GATES=Object.freeze([
    {id:'g1',type:'gate',label:'01 直线穿门',x:0,z:-24,w:7.6,h:4.675,targetHeight:2},
    {id:'g2',type:'gate',label:'02 左侧转向',x:-15,z:-46,w:7.6,h:4.675,targetHeight:2},
    {id:'g3',type:'gate',label:'03 交叉航线',x:12,z:-70,w:7.6,h:4.675,targetHeight:2},
    {id:'g4',type:'gate',label:'08 回程穿越',x:36,z:-105,w:7.6,h:4.675,targetHeight:2},
    {id:'g5',type:'gate',label:'05 远端转向',x:-35,z:-125,w:7.6,h:4.675,targetHeight:2},
    {id:'g6',type:'gate',label:'09 终点训练门',x:70,z:-60,w:7.6,h:4.675,targetHeight:2}
]);
export const TRAINING_RINGS=Object.freeze([
    {id:'r1',type:'ring',label:'04 精准钻环',x:-30,z:-80,y:3.8,radius:2.8,tube:.16,targetHeight:3.38},
    {id:'r2',type:'ring',label:'07 圆环进阶',x:55,z:-140,y:3.8,radius:2.8,tube:.16,targetHeight:3.38},
    {id:'r3',type:'ring',label:'06 远端圆环',x:0,z:-160,y:3.8,radius:2.8,tube:.16,targetHeight:3.38}
]);
export const CHALLENGE_ROUTE=Object.freeze([
    TRAINING_GATES[0],TRAINING_GATES[1],TRAINING_GATES[2],TRAINING_RINGS[0],
    TRAINING_GATES[4],TRAINING_RINGS[2],TRAINING_RINGS[1],TRAINING_GATES[3],TRAINING_GATES[5]
]);

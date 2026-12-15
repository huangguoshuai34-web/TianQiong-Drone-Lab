// One round credits each component's first removal and subsequent first return.
// The log is deliberately separate: repeated practice must not create extra credit.
export class AssemblyAssessment {
    constructor(partIds) {
        this.partIds = [...new Set(partIds)];
        this.reset();
    }

    reset() {
        this.stages = Object.fromEntries(this.partIds.map(id => [id, 0]));
        this.orderVerified = true;
    }

    commit(id, operation, orderChecked = true) {
        if (!Object.prototype.hasOwnProperty.call(this.stages, id)) return false;
        const stage = this.stages[id];
        if (operation === 'disassemble' && stage === 0) {
            this.stages[id] = 1;
            if (!orderChecked) this.orderVerified = false;
            return true;
        }
        if (operation === 'assemble' && stage === 1) {
            this.stages[id] = 2;
            if (!orderChecked) this.orderVerified = false;
            return true;
        }
        return false;
    }

    restore(saved) {
        this.reset();
        // Legacy saves have no proof of a complete round. Start their score at 0
        // while app.js preserves their physical component positions and log.
        if (saved?.version !== 1 || !saved.stages || typeof saved.stages !== 'object') return;
        for (const id of this.partIds) {
            const stage = saved.stages[id];
            if (stage === 1 || stage === 2) this.stages[id] = stage;
        }
        if (Object.values(this.stages).some(stage => stage > 0)) this.orderVerified = saved.orderVerified === true;
    }

    serialize() {
        return {version: 1, stages: {...this.stages}, orderVerified: this.orderVerified};
    }

    snapshot(orderErrors = 0) {
        const numericErrors = Number(orderErrors);
        const errors = Number.isFinite(numericErrors) ? Math.max(0, Math.floor(numericErrors)) : 0;
        const stages = Object.values(this.stages);
        const targetOperations = this.partIds.length * 2;
        const uniqueOperations = stages.reduce((sum, stage) => sum + stage, 0);
        const progress = targetOperations ? uniqueOperations / targetOperations : 0;
        const removedCount = stages.filter(stage => stage >= 1).length;
        const returnedCount = stages.filter(stage => stage === 2).length;
        const complete = this.partIds.length > 0 && returnedCount === this.partIds.length;
        const accuracyFactor = Math.max(0, 1 - errors / 10);
        const round = value => Math.round(value * 10) / 10;
        const completionPoints = round(70 * progress);
        const accuracyPoints = round(30 * progress * accuracyFactor);
        const badges = [];
        if (uniqueOperations > 0) badges.push({id: 'first-removal', title: '首拆启程'});
        if (removedCount === this.partIds.length && this.partIds.length) badges.push({id: 'all-removed', title: '拆解达人'});
        if (complete) badges.push({id: 'full-return', title: '回装完成'});
        if (complete && errors === 0 && this.orderVerified) badges.push({id: 'zero-errors', title: '规范工匠'});
        return {
            version: 1,
            uniqueOperations,
            targetOperations,
            removedCount,
            returnedCount,
            partCount: this.partIds.length,
            progress: round(progress * 100),
            complete,
            orderVerified: this.orderVerified,
            score: round(70 * progress + 30 * progress * accuracyFactor),
            breakdown: {
                completionPoints,
                completionMaximum: 70,
                accuracyPoints,
                accuracyMaximum: 30,
                accuracyFactor,
                orderErrors: errors,
                timePenalty: 0,
                formula: '70 × 完成比例 + 30 × 完成比例 × max(0, 1 − 顺序错误 / 10)'
            },
            stages: {...this.stages},
            badges
        };
    }
}

/** 一台可选的 ECS 实例规格。 */
export interface EcsCandidate {
	instanceType: string;
	memory: number;
	cpuCoreCount: number;
	zoneId: string;
	tradePrice: number;
}

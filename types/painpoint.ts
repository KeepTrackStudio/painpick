export interface PainPoint {
  id: string;
  category: string;
  keyword: string;
  problem_summary: string;
  tool_idea: string;
  source_title: string;
  source_url: string;
  created_at: string;
}

export interface ClusteredPainPoint extends PainPoint {
  clusterCount: number;
  relatedItems: PainPoint[];
  score: number;
  hasPaidIntentInCluster: boolean;
}

export interface KeywordStat {
  name: string;
  count: number;
}
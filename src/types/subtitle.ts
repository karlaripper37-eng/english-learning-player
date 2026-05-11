export type KeywordDetail = {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  exampleTranslation: string;
};

export type SentenceAnalysis = {
  grammar: string;
  phrases: string[];
  naturalExpression: string;
  explanation: string;
};

export type RawSubtitleItem = {
  id: string;
  startTime: number;
  endTime: number;
  english: string;
  chinese?: string;
  keywords?: KeywordDetail[];
  analysis?: Partial<SentenceAnalysis>;
};

export type SubtitleItem = {
  id: string;
  startTime: number;
  endTime: number;
  english: string;
  chinese: string;
  keywords: KeywordDetail[];
  analysis: SentenceAnalysis;
};

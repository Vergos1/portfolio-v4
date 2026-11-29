export type Credit = { title: string; author: string; license: string; source: string };

export type Faq = [string, string[]];
export type CvSkill = [name: string];
export type CvGroup = [string, CvSkill[]];
export type CvJob = [string, string, string, string[]];
export type CvEdu = [string, string];

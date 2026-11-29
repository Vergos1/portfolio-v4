export type ProjectType = 'shop' | 'cabinet' | 'site' | 'motion' | 'bot';
export type Fact = { big: string; label: string };
export type ProjectText = {
  title: string; client: string; role: string; term: string; short: string; task: string;
  did: string[]; result: Fact; quote: { text: string; who: string } | null; ndaNote?: string;
  result2?: Fact | null;
  rLead?: string;
  sLead?: string;
};
export type ProjectVideo = { webm: string; mp4: string };
export type Film = ProjectVideo & { poster: string; small?: ProjectVideo; audio?: boolean };
export type ProjectData = {
  slug: string; type: ProjectType; year: number; accent: string;
  cover: string; shots: string[]; nda?: string; stack: string;
  video?: ProjectVideo; film?: Film;
  uk: ProjectText; en: ProjectText;
};
export type Project = Omit<ProjectData, 'uk' | 'en'> & ProjectText;

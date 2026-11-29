export type BriefNeed = 'site' | 'shop' | 'app' | 'motion' | 'bot' | 'audit';
export type BriefBudget = 'b0' | 'b1' | 'b2' | 'b3';
export type BriefWhen = 'w0' | 'w1' | 'w2';
export type BriefPage = 'home' | 'contact';
export type BriefField = 'name' | 'email' | 'msg';

export type BriefPayload = {
  name: string;
  email: string;
  message: string;
  need: BriefNeed[];
  budget?: BriefBudget;
  when?: BriefWhen;
  page: BriefPage;
  locale: 'uk' | 'en';
  company_site: string;
  altcha: string;
};

export type Brief = Omit<BriefPayload, 'company_site' | 'altcha'>;

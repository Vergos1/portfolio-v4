export type LabMessageValues = Record<string, string | number>;

export type LabDemoContext = {
  root: HTMLElement;
  reduced: boolean;
  fine: boolean;
  locale: string;
  t: (key: string, values?: LabMessageValues) => string;
  raw: (key: string) => unknown;
  announce: (text: string) => void;
};

export type LabDemoHandle = {
  pause: () => void;
  resume: () => void;
  destroy: () => void;
};

export type LabDemoModule = {
  mount: (ctx: LabDemoContext) => LabDemoHandle;
};

export type LabDemoEntry = {
  id: string;
  load: () => Promise<LabDemoModule>;
};

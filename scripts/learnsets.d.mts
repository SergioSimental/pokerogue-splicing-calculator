export interface MoveLists {
  level: [level: number, move: string][];
  tms: string[];
  formLevel: Map<string, [level: number, move: string][]>;
  formTms: Map<string, string[]>;
  formKeys: (string | null)[];
  evolvesInto: string[];
}
export function readMoveLists(segment: string, id: string): MoveLists;
export function createLearnsets(lists: Map<string, MoveLists>): (id: string, form?: string) => { level: [level: number, move: string][]; tms: string[] };

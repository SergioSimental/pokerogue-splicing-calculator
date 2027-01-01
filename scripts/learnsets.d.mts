export interface MoveLists {
  level: [level: number, move: string][];
  tms: string[];
  formLevel: Map<string, [level: number, move: string][]>;
  formTms: Map<string, string[]>;
  formKeys: (string | null)[];
  evolvesInto: string[];
}
export function readMoveLists(segment: string, id: string): MoveLists;
export function readEggMoves(text: string): Map<string, string[]>;
export function createLearnsets(lists: Map<string, MoveLists>, eggMoves?: Map<string, string[]>): (id: string, form?: string) => {
  level: [level: number, move: string][];
  tms: string[];
  egg: { from: string; moves: string[] } | undefined;
};

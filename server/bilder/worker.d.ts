export function boxOf(text: string | null | undefined): string | null;
declare const worker: { fetch(request: Request, env: { MAPILLARY_TOKEN?: string; LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }): Promise<Response> };
export default worker;
export function valid(alerts: unknown[], now: number): { id: string; info: { lang: string; level: number; name: string }[] }[];
export function read(text: string, now: number): { identifier?: string; references?: string }[];
export function bulletin(xml: string): any;
export function mountain(xml: string): any;

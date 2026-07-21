export interface AiProvider { generate<T>(feature:string,input:Record<string,unknown>):Promise<T>; }
export class DisabledAiProvider implements AiProvider { async generate<T>():Promise<T>{throw new Error('AI feature is disabled in MVP');} }

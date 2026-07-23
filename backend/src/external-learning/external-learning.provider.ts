export type ExternalLearningSyncContext={organizationId:number,sourceId:number,requestedBy:number}
export type ExternalLearningSyncResult={received:number,created:number,failed:number,errors:Array<{row?:number,message:string}>}

/** Vendor-neutral contract. API/HUIPINDU implementations can be added without changing domain services. */
export interface ExternalLearningProvider{
  readonly sourceType:string
  testConnection(context:ExternalLearningSyncContext):Promise<{ok:boolean,message:string}>
  sync(context:ExternalLearningSyncContext):Promise<ExternalLearningSyncResult>
}


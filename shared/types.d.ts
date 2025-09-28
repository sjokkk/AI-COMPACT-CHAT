export {};

declare global {
  interface Window {
    api: {
      vault: {
        path(): Promise<string>
        listFiles(): Promise<{name:string, path:string}[]>
        importFiles(paths: string[]): Promise<boolean>
        exportZip(): Promise<boolean>
        deleteAll(): Promise<boolean>
      }
      settings: {
        get(): Promise<any>
        set(data: any): Promise<boolean>
      }
      chats: {
        list(): Promise<{id:string, file:string}[]>
        load(id: string): Promise<any>
        save(chat: any): Promise<boolean>
      }
      provider: {
        call(provider: string, payload: any): Promise<any>
      }
    }
  }
}

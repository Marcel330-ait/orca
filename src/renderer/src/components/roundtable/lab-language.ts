import { createContext, useContext } from 'react'

export type LabLanguage = 'zh' | 'en'
export const LabLanguageContext = createContext<LabLanguage>('zh')

export function useLabLanguage(): LabLanguage {
  return useContext(LabLanguageContext)
}

export const roomCopy = {
  zh: {
    brand: 'Roundtable',
    navigation: '群聊列表',
    newRoom: '新建群聊',
    limit: '停止当前讨论后可新建群聊',
    history: '群聊记录',
    empty: '暂无群聊',
    local: 'Orca · 本地工作区',
    language: 'English',
    loading: '正在加载群聊…',
    loadFailure: '无法加载群聊，请重新启动 Roundtable。',
    retry: '操作失败，请重试。',
    people: '成员',
    download: '导出 JSON',
    archived: '只读记录，可导出消息与投递状态。'
  },
  en: {
    brand: 'Roundtable',
    navigation: 'Rooms',
    newRoom: 'New room',
    limit: 'Stop the current discussion to start a room.',
    history: 'History',
    empty: 'No rooms yet',
    local: 'Orca · Local',
    language: '简体中文',
    loading: 'Loading rooms…',
    loadFailure: 'Could not load rooms. Restart Roundtable.',
    retry: 'Could not complete this action. Try again.',
    people: 'Members',
    download: 'Export JSON',
    archived: 'This room is read-only. You can export messages and delivery details.'
  }
}

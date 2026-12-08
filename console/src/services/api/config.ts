import { workspace } from '@/auth/workspace'
import { API_BASE_URL } from '@/config/env'

export { API_BASE_URL }
export const IS_BACKEND_ENABLED = Boolean(API_BASE_URL) && workspace !== 'demo'

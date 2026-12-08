import { apiRequest, type ApiResponse } from './http'

export interface UserManagementSiteOption {
  id: number
  slug: string
  name: string
  city?: string
}

export interface UserManagementOrgOption {
  id: number
  name: string
  sites: UserManagementSiteOption[]
}

export interface UserManagementOptions {
  organisations: UserManagementOrgOption[]
  roles: string[]
}

export interface ApiUserMembership {
  organisation_id: number
  site_id: number | null
  site_slug?: string | null
  role: string
  permissions?: string[]
}

export interface ApiUserRecord {
  id: number | string
  email: string
  full_name: string
  is_active: boolean
  created_at: string
  revision: number
  etag?: string
  memberships: ApiUserMembership[]
}

export interface CreateApiUserInput {
  email: string
  full_name: string
  password: string
  is_active: boolean
  memberships: {
    organisation_id: number
    site_id: number | null
    role: string
  }[]
}

interface UsersListResponse {
  items?: ApiUserRecord[]
  nextCursor?: string | number | null
}

export async function fetchUserManagementOptions(): Promise<UserManagementOptions> {
  const res = await apiRequest<{
    organisations?: UserManagementOrgOption[]
    organizations?: UserManagementOrgOption[]
    roles?: string[]
  }>('/api/v1/user-management/options')
  return {
    organisations: res.data.organisations ?? res.data.organizations ?? [],
    roles: res.data.roles ?? [],
  }
}

export async function listAllApiUsers(): Promise<ApiUserRecord[]> {
  const collected: ApiUserRecord[] = []
  let cursor: string | number = 0
  let safety = 0
  while (safety < 40) {
    safety++
    const res: ApiResponse<UsersListResponse | ApiUserRecord[]> = await apiRequest<UsersListResponse | ApiUserRecord[]>(
      `/api/v1/users?limit=50&cursor=${encodeURIComponent(String(cursor))}`,
    )
    if (Array.isArray(res.data)) {
      collected.push(...res.data)
      break
    }
    const items = res.data?.items ?? []
    collected.push(...items)
    const next: string | number | null | undefined = res.data?.nextCursor
    if (next === null || next === undefined || next === '' || next === cursor) break
    cursor = next
  }
  return collected
}

export async function createApiUser(payload: CreateApiUserInput): Promise<ApiUserRecord> {
  const res = await apiRequest<ApiUserRecord>('/api/v1/users', {
    method: 'POST',
    body: payload,
  })
  return {
    ...res.data,
    etag: res.etag ?? `"${res.data.revision}"`,
  }
}

export async function getApiUser(id: number | string): Promise<ApiUserRecord> {
  const res = await apiRequest<ApiUserRecord>(`/api/v1/users/${encodeURIComponent(String(id))}`)
  return {
    ...res.data,
    etag: res.etag ?? `"${res.data.revision}"`,
  }
}

export async function patchApiUser(
  id: number | string,
  payload: { email?: string; full_name?: string; password?: string; is_active?: boolean },
  etag: string,
): Promise<ApiUserRecord> {
  const res = await apiRequest<ApiUserRecord>(`/api/v1/users/${encodeURIComponent(String(id))}`, {
    method: 'PATCH',
    body: payload,
    ifMatch: etag,
  })
  return {
    ...res.data,
    etag: res.etag ?? `"${res.data.revision}"`,
  }
}

export async function replaceApiUserMemberships(
  id: number | string,
  memberships: { organisation_id: number; site_id: number | null; role: string }[],
  etag: string,
): Promise<ApiUserRecord> {
  const res = await apiRequest<ApiUserRecord>(`/api/v1/users/${encodeURIComponent(String(id))}/memberships`, {
    method: 'PUT',
    body: { memberships },
    ifMatch: etag,
  })
  return {
    ...res.data,
    etag: res.etag ?? `"${res.data.revision}"`,
  }
}

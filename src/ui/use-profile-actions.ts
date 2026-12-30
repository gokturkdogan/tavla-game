import { send } from './api'
import type { ProfileActions, ProfileInput } from './profile-form'
import { forgetPush } from './pwa/push-client'
import { clearTabStores } from './tab-store'

/** Profili kaydetme ve çıkış. */
export function useProfileActions(onSaved: (profile: ProfileInput) => void): ProfileActions {
  return {
    async save(profile) {
      const failed = await send('PUT', '/api/profil', { ad: profile.name, avatar: profile.avatar, dil: profile.locale })
      if (!failed) onSaved(profile)
      return failed
    },
    async signOut() {
      const failed = await send('DELETE', '/api/oturum')
      if (failed) return failed
      await forgetPush()
      // Sayfa baştan açılır, önceki oyuncunun bellekteki ekranları da gider.
      clearTabStores()
      location.replace('/')
      return null
    },
  }
}

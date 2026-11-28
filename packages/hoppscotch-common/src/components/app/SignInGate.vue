<template>
  <!--
    Required sign-in screen (local change).
    Covers the whole app until the visitor is signed in. Accounts are
    invite-only (enforced by the backend); magic-link sign-in is disabled.
  -->
  <div
    v-if="showGate"
    class="fixed inset-0 z-[1000] flex items-center justify-center bg-primary p-4"
  >
    <div
      class="flex w-full max-w-sm flex-col items-center space-y-6 rounded-lg border border-divider bg-primaryLight p-8 text-center"
    >
      <img
        :src="`${baseUrl}logo.png`"
        alt=""
        class="h-12 w-12"
        @error="($event.target as HTMLImageElement).style.display = 'none'"
      />
      <div class="space-y-2">
        <h1 class="text-lg font-semibold text-secondaryDark">
          {{ t("auth.login_to_hoppscotch") }}
        </h1>
        <p class="text-secondaryLight">
          Sign in to continue. Access is by invitation only.
        </p>
      </div>

      <div
        v-if="notInvited"
        class="w-full rounded border border-red-500 bg-red-500/10 p-3 text-left text-red-500"
      >
        This account has not been invited. Ask an administrator to invite your
        email address, then sign in with the Google account for that address.
      </div>

      <div v-if="loadingProviders" class="flex justify-center">
        <HoppSmartSpinner />
      </div>

      <div v-else class="flex w-full flex-col space-y-2">
        <HoppButtonSecondary
          v-for="provider in providers"
          :key="provider.id"
          outline
          filled
          class="w-full justify-center"
          :icon="provider.icon"
          :loading="busy === provider.id"
          :label="provider.label"
          @click="signIn(provider)"
        />
        <p v-if="!providers.length" class="text-secondaryLight">
          No sign-in method is configured. An administrator must set up Google
          sign-in in the admin dashboard.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import * as E from "fp-ts/Either"

import { useI18n } from "@composables/i18n"
import { useReadonlyStream } from "@composables/stream"
import { platform } from "~/platform"

import IconGithub from "~icons/auth/github"
import IconGoogle from "~icons/auth/google"
import IconMicrosoft from "~icons/auth/microsoft"

const t = useI18n()
const baseUrl = import.meta.env.BASE_URL ?? "/"
const route = useRoute()
const router = useRouter()

const probableUser = useReadonlyStream(
  platform.auth.getProbableUserStream(),
  platform.auth.getProbableUser()
)

// Pages that must work without a session (OAuth callbacks used by requests)
const PUBLIC_ROUTE_PREFIXES = ["/oauth"]

const showGate = computed(
  () =>
    !probableUser.value &&
    !PUBLIC_ROUTE_PREFIXES.some((p) => route.path.startsWith(p))
)

type Provider = {
  id: string
  label: string
  icon: typeof IconGoogle
  action: () => Promise<unknown> | unknown
}

const ALL_PROVIDERS: Provider[] = [
  {
    id: "GOOGLE",
    label: "Continue with Google",
    icon: IconGoogle,
    action: () => platform.auth.signInUserWithGoogle(),
  },
  {
    id: "MICROSOFT",
    label: "Continue with Microsoft",
    icon: IconMicrosoft,
    action: () => platform.auth.signInUserWithMicrosoft(),
  },
  {
    id: "GITHUB",
    label: "Continue with GitHub",
    icon: IconGithub,
    action: () => platform.auth.signInUserWithGithub(),
  },
]

const providers = ref<Provider[]>([])
const loadingProviders = ref(true)
const busy = ref<string | null>(null)
const notInvited = ref(false)

const signIn = async (provider: Provider) => {
  busy.value = provider.id
  try {
    await provider.action()
  } finally {
    busy.value = null
  }
}

onMounted(async () => {
  // The backend sends ?auth_error=not_invited when sign-up is refused
  const url = new URL(window.location.href)
  if (url.searchParams.get("auth_error") === "not_invited") {
    notInvited.value = true
    await router.isReady()
    const { auth_error: _ignored, ...query } = router.currentRoute.value.query
    router.replace({ query })
  }

  const res = await platform.auth.getAllowedAuthProviders()
  if (E.isRight(res)) {
    providers.value = ALL_PROVIDERS.filter((p) => res.right.includes(p.id))
  }
  loadingProviders.value = false
})
</script>

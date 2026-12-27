<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useAuthenticationStore } from '@shared/stores/authentication'
import ApplePayDashboardView from '../applepay/ApplePayDashboardView.vue'
import BudgetLanding from './BudgetLanding.vue'

// this is the site's home page, so signed-out visitors see it too
const { isAuthenticated } = storeToRefs(useAuthenticationStore())
</script>

<template>
  <ApplePayDashboardView v-if="isAuthenticated" />
  <BudgetLanding v-else />
</template>

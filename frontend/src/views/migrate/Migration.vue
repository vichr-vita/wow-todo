<template>
	<!-- The Import category: the services to import from, listed like a trainer's
	entries, each with an item icon for the way it imports (file, sign-in, key, CSV). -->
	<Card :title="$t('migrate.title')">
		<p>{{ $t('migrate.description') }}</p>
		<ul class="migration-services">
			<li
				v-for="{name, id, kind} in availableMigrators"
				:key="id"
			>
				<RouterLink
					class="migration-service-link wow-row"
					:to="kind === 'csv' ? {name: 'migrate.csv'} : {name: 'migrate.service', params: {service: id}}"
					data-sound="click"
				>
					<img
						class="migration-service-icon"
						alt=""
						:src="MIGRATION_KIND_ICONS[kind]"
					>
					{{ name }}
				</RouterLink>
			</li>
		</ul>
	</Card>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

import Card from '@/components/misc/Card.vue'
import {MIGRATORS, MIGRATION_KIND_ICONS, type Migrator} from './migrators'
import {useTitle} from '@/composables/useTitle'
import {useConfigStore} from '@/stores/config'

const {t} = useI18n({useScope: 'global'})

useTitle(() => t('migrate.title'))

const configStore = useConfigStore()
const availableMigrators = computed(() => configStore.available_migrators
	.filter((id): id is keyof typeof MIGRATORS => Object.prototype.hasOwnProperty.call(MIGRATORS, id))
	.map((id): Migrator => MIGRATORS[id]),
)
</script>

<style lang="scss" scoped>
.migration-services {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(wow-px(150), 1fr));
	gap: wow-px(2) wow-px(10);
	margin: wow-px(10) 0 0;
	list-style: none;
}

.migration-service-link {
	gap: wow-px(6);
	padding-block: wow-px(3);
	text-decoration: none;
}

// An item icon in its dark slot edge, as in a trainer or merchant list.
.migration-service-icon {
	inline-size: wow-px(26);
	block-size: wow-px(26);
	flex: none;
	border: 1px solid rgba(0, 0, 0, .9);
	box-shadow: 0 0 0 1px rgba(107, 100, 87, .6);
}
</style>

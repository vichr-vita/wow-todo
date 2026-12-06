<!-- Plays an audio quest item inline: a small gold "Play" label until the file is loaded, then
     a Classic player: a red Play/Pause button, a cast bar that fills as it plays, and the time. -->
<template>
	<div
		v-if="blobUrl"
		class="audio-player"
	>
		<audio
			ref="playerRef"
			:src="blobUrl"
			autoplay
			@play="onPlay"
			@pause="paused = true"
			@timeupdate="position = playerRef?.currentTime ?? 0"
			@durationchange="duration = Number.isFinite(playerRef?.duration) ? playerRef!.duration : 0"
			@error="onAudioError"
		/>
		<XButton
			class="audio-toggle"
			:shadow="false"
			:aria-label="$t(paused ? 'task.attachment.playFile' : 'task.attachment.pauseFile', {file: attachment.file?.name})"
			@click="paused ? play() : playerRef?.pause()"
		>
			{{ paused ? $t('task.attachment.play') : $t('task.attachment.pause') }}
		</XButton>
		<!-- The cast bar: its fill follows the playback position, and dragging it seeks. -->
		<input
			class="audio-bar"
			type="range"
			min="0"
			:max="duration"
			step="any"
			:value="position"
			:style="{'--played': duration > 0 ? `${position / duration * 100}%` : '0%'}"
			:aria-label="$t('task.attachment.seek', {file: attachment.file?.name})"
			:aria-valuetext="`${formatTime(position)} / ${formatTime(duration)}`"
			@input="seek"
		>
		<span class="audio-time">{{ formatTime(position) }} / {{ formatTime(duration) }}</span>
	</div>
	<XButton
		v-else
		:loading="loading"
		:aria-label="$t('task.attachment.playFile', {file: attachment.file?.name})"
		class="audio-play"
		variant="tertiary"
		:shadow="false"
		@click="loadAudio()"
	>
		{{ $t('task.attachment.play') }}
	</XButton>
</template>

<script lang="ts">
// Module scope: starting a player pauses whichever one was playing before it.
let playing: HTMLAudioElement | null = null
</script>

<script setup lang="ts">
import {onBeforeUnmount, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {fetchAttachmentUrl, releaseAttachmentUrl} from '@/helpers/attachments'
import {isRequestContextAbort} from '@/client/requestContext'
import type {TaskAttachment as IAttachment} from '@/client/generated'
import {error} from '@/message'

const props = defineProps<{
	attachment: IAttachment
}>()

const {t} = useI18n({useScope: 'global'})

const blobUrl = ref<string | undefined>(undefined)
const playerRef = ref<HTMLAudioElement | null>(null)
const loading = ref(false)
const paused = ref(true)
const position = ref(0)
const duration = ref(0)
let unmounted = false
let previewEpoch = 0

// Fetched on demand: the download endpoint needs the auth header, so no plain-url streaming.
async function loadAudio() {
	if (loading.value || blobUrl.value) {
		return
	}

	loading.value = true
	const epoch = previewEpoch
	try {
		const url = await fetchAttachmentUrl({id: props.attachment.id!, task_id: props.attachment.task_id!})
		if (unmounted || epoch !== previewEpoch) {
			releaseAttachmentUrl(url)
			return
		}
		blobUrl.value = url
	} catch (e) {
		if (!unmounted && epoch === previewEpoch && !isRequestContextAbort(e)) error(e)
	} finally {
		if (epoch === previewEpoch) loading.value = false
	}
}

// Undecodable files only fail once the element has the blob, so swap back to the play button.
function onAudioError() {
	if (unmounted || blobUrl.value === undefined) {
		return
	}

	if (playing === playerRef.value) {
		playing = null
	}

	releaseAttachmentUrl(blobUrl.value)
	blobUrl.value = undefined
	error({message: t('task.attachment.audioError')})
}

function formatTime(seconds: number) {
	const whole = Math.floor(seconds)
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function seek(e: Event) {
	if (playerRef.value) {
		playerRef.value.currentTime = Number((e.target as HTMLInputElement).value)
	}
}

function onPlay(e: Event) {
	paused.value = false
	const player = e.currentTarget as HTMLAudioElement

	if (playing !== null && playing !== player) {
		playing.pause()
	}
	playing = player
}

async function play() {
	if (blobUrl.value === undefined) {
		// The element autoplays as soon as it gets the blob.
		await loadAudio()
		return
	}

	try {
		await playerRef.value?.play()
	} catch {
		// AbortError when another player pauses this one mid-start, NotAllowedError without a user gesture - neither deserves a toast.
	}
}

function releaseAudio() {
	previewEpoch++
	loading.value = false
	paused.value = true
	position.value = 0
	duration.value = 0
	if (playing === playerRef.value) {
		playing?.pause()
		playing = null
	}
	if (blobUrl.value !== undefined) {
		releaseAttachmentUrl(blobUrl.value)
		blobUrl.value = undefined
	}
}

// Scalar key: an array getter always compares changed, so every list refetch would kill playback.
watch(() => `${props.attachment.task_id}-${props.attachment.id}`, releaseAudio, {flush: 'sync'})
onBeforeUnmount(() => {
	unmounted = true
	releaseAudio()
})

defineExpose({play})
</script>

<style scoped lang="scss">
.audio-player {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4) wow-px(8);
	inline-size: 100%;
	max-inline-size: 30rem;
}

.audio-toggle {
	flex: 0 0 auto;
}

// A Classic status bar: the dark trough in its thin border, filled in cast bar gold.
.audio-bar {
	flex: 1 1 8rem;
	min-inline-size: 0;
	block-size: wow-px(12);
	margin: 0;
	appearance: none;
	border: 1px solid #000000;
	box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);
	background:
		url('#{$wow-textures}/targetingframe/ui-statusbar.png') 0 0 / 100% 100%,
		linear-gradient(to right, #ffb300 var(--played), rgba(0, 0, 0, .7) var(--played));
	background-blend-mode: multiply;
	cursor: pointer;

	&::-webkit-slider-thumb {
		appearance: none;
		inline-size: 2px;
		block-size: wow-px(12);
		background: var(--wow-white);
	}

	&::-moz-range-thumb {
		inline-size: 2px;
		block-size: wow-px(12);
		border: 0;
		border-radius: 0;
		background: var(--wow-white);
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 2px;
	}
}

// Printed in the surrounding text colour: ink on the parchment page.
.audio-time {
	flex: 0 0 auto;
	color: var(--text);
	font-family: $wow-font;
	font-size: .8em;
	font-variant-numeric: tabular-nums;
}

.audio-play {
	min-block-size: 0;
	padding: 0;
	font-size: .8em;
}
</style>

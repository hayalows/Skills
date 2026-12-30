// Distinct cooperative contract. These labels describe observed outputs only.
export const HOSTED_SCOPE = 'cooperative-hosted-output-preview';
export const HOSTED_PROFILE = 'hosted-turn-snapshots-v1';
export const HOSTED_AUTHORITY = 'cooperative-hosted-public-output-preview';
export const HOSTED_OBSERVATION = 'agora-hosted-output-observation-v1';
export const HOSTED_CONFIRMATION = 'agora-hosted-output-confirmation-v1';
export const HOSTED_OUTPUT = 'hosted-output-observed';
export const HOSTED_UNEXPECTED = 'hosted-unexpected-effect';
export const STRICT_SCOPE = 'external-observed-data-only';
export const externalScope = scope => scope === STRICT_SCOPE || observedOutputScope(scope);
export const acceptedEffect = scope => scope === LIVE_SCOPE ? LIVE_OUTPUT : scope === LOCAL_SCOPE ? LOCAL_OUTPUT : scope === WAVE_SCOPE ? WAVE_OUTPUT : scope === HOSTED_SCOPE ? HOSTED_OUTPUT : 'data-only-observed';

export const WAVE_SCOPE = 'cooperative-host-recorded-wave-preview';
export const WAVE_PROFILE = 'host-recorded-lifecycle-v1';
export const WAVE_AUTHORITY = 'cooperative-host-recorded-public-wave';
export const WAVE_OBSERVATION = 'agora-host-recorded-lifecycle-v1';
export const WAVE_CONFIRMATION = 'agora-host-recorded-confirmation-v1';
export const WAVE_OUTPUT = 'host-recorded-output-observed';
export const observedOutputScope = scope => scope === LIVE_SCOPE || scope === LOCAL_SCOPE || scope === HOSTED_SCOPE || scope === WAVE_SCOPE;
export const enrollmentFor = (source,scope) =>
  scope===LIVE_SCOPE ? source.live : scope===LOCAL_SCOPE ? source.local : scope===WAVE_SCOPE ? source.wave : scope===HOSTED_SCOPE ? source.hosted : source.real;

// Separate local cooperative output evidence class; synthetic prototype only.
export const LOCAL_SCOPE='cooperative-local-process-output';
export const LOCAL_PROFILE='local-client-stdio-v1';
export const LOCAL_AUTHORITY='cooperative-local-process-public-output';
export const LOCAL_OUTPUT='local-process-output-observed';
export const LOCAL_OBSERVATION='agora-local-process-observation-v1';
export const LOCAL_CONFIRMATION='agora-local-process-confirmation-v1';

 // Separate early-prefix source class, currently only public synthetic fixtures.
export const LIVE_SCOPE='cooperative-local-live-process-output';
export const LIVE_PROFILE='local-live-prefix-v1';
export const LIVE_AUTHORITY='cooperative-local-live-public-output';
export const LIVE_OUTPUT='local-live-output-observed';
export const LIVE_OBSERVATION='agora-local-live-observation-v1';
export const LIVE_CONFIRMATION='agora-local-live-confirmation-v1';

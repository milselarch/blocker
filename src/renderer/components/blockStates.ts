import Enum from '../Enum'

/**
 * The states the block view moves through:
 *
 * unblocked -> blocked -> waiting -> waited -> allowing -> blocked ...
 */
const BLOCK_STATES = Enum('unblocked', 'blocked', 'waiting', 'waited', 'allowing')

export type BlockState = 'unblocked' | 'blocked' | 'waiting' | 'waited' | 'allowing'

export default BLOCK_STATES

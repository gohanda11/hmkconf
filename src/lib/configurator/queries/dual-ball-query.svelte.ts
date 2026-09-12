/*
 * This program is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free Software
 * Foundation, either version 3 of the License, or (at your option) any later
 * version.
 *
 * This program is distributed in the hope that it will be useful, but WITHOUT
 * ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along with
 * this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { t } from "$lib/i18n.svelte"
import { keyboardContext, type SetDualConfigParams } from "$lib/keyboard"
import {
  HMK_DUAL_CONFIG_MIN_VERSION,
  HMK_DUAL_SIDE_LEFT,
  HMK_DUAL_SIDE_RIGHT,
  type HMK_DualConfigResult,
} from "$lib/libhmk/commands/dual-config"
import { Context, resource, type ResourceReturn } from "runed"
import { toast } from "svelte-sonner"
import { optimisticUpdate } from "."

export class DualBallQuery {
  left: ResourceReturn<HMK_DualConfigResult | undefined>
  right: ResourceReturn<HMK_DualConfigResult | undefined>
  #keyboard = keyboardContext.get()

  constructor() {
    // GET_DUAL_CONFIG is not supported before firmware v0x010c and
    // would block the command queue, so skip the fetch on older firmware.
    const dualAvailable = this.#keyboard.version >= HMK_DUAL_CONFIG_MIN_VERSION
    this.left = resource(
      () => {},
      () =>
        dualAvailable
          ? this.#keyboard.getDualConfig(HMK_DUAL_SIDE_LEFT)
          : Promise.resolve(undefined),
    )
    this.right = resource(
      () => {},
      () =>
        dualAvailable
          ? this.#keyboard.getDualConfig(HMK_DUAL_SIDE_RIGHT)
          : Promise.resolve(undefined),
    )
  }

  async set(params: SetDualConfigParams) {
    const { side, data } = params
    const target = side === HMK_DUAL_SIDE_LEFT ? this.left : this.right
    await optimisticUpdate({
      resource: target,
      optimisticFn: (current) => {
        if (!current) return current
        return { ...current, config: data }
      },
      updateFn: () => this.#keyboard.setDualConfig(params),
      onError: (err) =>
        toast.error(t("pointing.saveFailed", { error: String(err) })),
    })
  }
}

export const dualBallQueryContext = new Context<DualBallQuery>(
  "hmk-dual-ball-query",
)

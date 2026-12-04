import { Request, Response } from 'express'
import { body, validationResult, matchedData } from 'express-validator'
import apiHelpers from '../../helpers/apiHelpers'
import Messengers from '../../helpers/messengers'
import { Sanitizer } from '../../helpers/sanitizer'
import { BcryptCheck, BcryptMake } from '../../helpers/bcryptHelpers'
import UserModel from '../../../models/UserModel'

export const ChangePasswordValidation = [
  body('current_password').notEmpty().withMessage(Messengers.error.champs.requis),
  body('new_password')
    .notEmpty().withMessage(Messengers.error.champs.requis)
    .isLength({ min: 8 }).withMessage('8 ' + Messengers.error.string.min),
]

export default class ChangePasswordController {
  static async change(req: Request, res: Response): Promise<void> {
    const responseJson = { ...apiHelpers.DEFAULT_RESPONSE_JSON }
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        responseJson.statut = false
        responseJson.message = Messengers.error.general.default
        responseJson.errors = Sanitizer.arrayToKeyObject('path', errors.array() as [])
        res.status(400).json(responseJson)
        return
      }

      const data = matchedData(req)
      const userId = Number(req.headers.auth_user)

      const user = await UserModel.findOne({
        where: { id: userId },
        attributes: { include: ['password'] },
      })
      if (!user) {
        throw new Error('__messageFormatted__' + Messengers.error.compte.statut_not_found)
      }

      const hash = user.getDataValue('password') as string

      const currentOk = await BcryptCheck(data.current_password, hash)
      if (!currentOk) {
        throw new Error('__messageFormatted__current_password__' + Messengers.error.password.incorrect)
      }

      const sameAsOld = await BcryptCheck(data.new_password, hash)
      if (sameAsOld) {
        throw new Error('__messageFormatted__new_password__' + Messengers.error.password.identique_a_lancien)
      }

      const newHash = await BcryptMake(data.new_password)
      if (!newHash) {
        throw new Error('')
      }

      await UserModel.update(
        { password: newHash, updated_at: Sanitizer.getTimeByTimezone() },
        { where: { id: userId } }
      )

      responseJson.statut = true
      responseJson.message = 'Mot de passe modifié avec succès'
      res.status(200).json(responseJson)
    } catch (err) {
      res.status(400).json(apiHelpers.bindError(err as Error))
    }
  }
}
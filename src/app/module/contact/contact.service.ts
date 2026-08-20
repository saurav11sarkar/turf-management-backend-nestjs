import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from 'src/app/helpers/buildWhereConditions';
import paginationHelper, { IOptions } from 'src/app/helpers/pagenation';
import { IFilterParams } from 'src/app/helpers/pick';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { Contact, ContactDocument } from './entities/contact.entity';

@Injectable()
export class ContactService {
  constructor(
    @InjectModel(Contact.name)
    private readonly contactModel: Model<ContactDocument>,
  ) {}

  async createContact(createContactDto: CreateContactDto) {
    return this.contactModel.create(createContactDto);
  }

  async getAllContacts(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, [
      'phone',
      'email',
      'location',
      'hours',
    ]);

    const data = await this.contactModel
      .find(whereConditions)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit);
    const total = await this.contactModel.countDocuments(whereConditions);

    return { meta: { page, limit, total }, data };
  }

  async getSingleContact(id: string) {
    const contact = await this.contactModel.findById(id);
    if (!contact) throw new HttpException('Contact is not found', 404);
    return contact;
  }

  async updateContact(id: string, updateContactDto: UpdateContactDto) {
    const contact = await this.contactModel.findByIdAndUpdate(
      id,
      updateContactDto,
      { new: true },
    );
    if (!contact) throw new HttpException('Contact is not found', 404);
    return contact;
  }

  async deleteContact(id: string) {
    const contact = await this.contactModel.findByIdAndDelete(id);
    if (!contact) throw new HttpException('Contact is not found', 404);
    return contact;
  }
}

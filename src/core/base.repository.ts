import { Model, Document } from 'mongoose';
import { QueryFilter } from '../types';

export interface IBaseRepository<T extends Document> {
  findById(id: string, projection?: any, options?: any): Promise<T | null>;
  findOne(filter: QueryFilter<T>, projection?: any, options?: any): Promise<T | null>;
  find(filter: QueryFilter<T>, projection?: any, options?: any): Promise<T[]>;
  create(data: Partial<T>): Promise<T>;
  updateById(id: string, update: any, options?: any): Promise<T | null>;
  updateOne(filter: QueryFilter<T>, update: any, options?: any): Promise<T | null>;
  deleteById(id: string): Promise<T | null>;
  count(filter: QueryFilter<T>): Promise<number>;
  exists(filter: QueryFilter<T>): Promise<boolean>;
}

export abstract class BaseRepository<T extends Document> implements IBaseRepository<T> {
  protected readonly model: Model<T>;

  constructor(model: Model<T>) {
    this.model = model;
  }

  async findById(id: string, projection?: any, options?: any): Promise<T | null> {
    const doc = await this.model.findById(id, projection, options).exec();
    return doc as unknown as T | null;
  }

  async findOne(filter: QueryFilter<T>, projection?: any, options?: any): Promise<T | null> {
    const doc = await this.model.findOne(filter, projection, options).exec();
    return doc as unknown as T | null;
  }

  async find(filter: QueryFilter<T>, projection?: any, options?: any): Promise<T[]> {
    const docs = await this.model.find(filter, projection, options).exec();
    return docs as unknown as T[];
  }

  async create(data: Partial<T>): Promise<T> {
    const doc = await this.model.create(data);
    return doc as unknown as T;
  }

  async updateById(id: string, update: any, options: any = { new: true }): Promise<T | null> {
    const doc = await this.model.findByIdAndUpdate(id, update, options).exec();
    return doc as unknown as T | null;
  }

  async updateOne(filter: QueryFilter<T>, update: any, options: any = { new: true }): Promise<T | null> {
    const doc = await this.model.findOneAndUpdate(filter, update, options).exec();
    return doc as unknown as T | null;
  }

  async deleteById(id: string): Promise<T | null> {
    const doc = await this.model.findByIdAndDelete(id).exec();
    return doc as unknown as T | null;
  }

  async count(filter: QueryFilter<T>): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }

  async exists(filter: QueryFilter<T>): Promise<boolean> {
    const result = await this.model.exists(filter).exec();
    return result !== null;
  }
}

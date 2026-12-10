"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseRepository = void 0;
class BaseRepository {
    model;
    constructor(model) {
        this.model = model;
    }
    async findById(id, projection, options) {
        const doc = await this.model.findById(id, projection, options).exec();
        return doc;
    }
    async findOne(filter, projection, options) {
        const doc = await this.model.findOne(filter, projection, options).exec();
        return doc;
    }
    async find(filter, projection, options) {
        const docs = await this.model.find(filter, projection, options).exec();
        return docs;
    }
    async create(data) {
        const doc = await this.model.create(data);
        return doc;
    }
    async updateById(id, update, options = { new: true }) {
        const doc = await this.model.findByIdAndUpdate(id, update, options).exec();
        return doc;
    }
    async updateOne(filter, update, options = { new: true }) {
        const doc = await this.model.findOneAndUpdate(filter, update, options).exec();
        return doc;
    }
    async deleteById(id) {
        const doc = await this.model.findByIdAndDelete(id).exec();
        return doc;
    }
    async count(filter) {
        return this.model.countDocuments(filter).exec();
    }
    async exists(filter) {
        const result = await this.model.exists(filter).exec();
        return result !== null;
    }
}
exports.BaseRepository = BaseRepository;
//# sourceMappingURL=base.repository.js.map
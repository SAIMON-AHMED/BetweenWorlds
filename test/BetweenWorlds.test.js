const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BetweenWorlds", function () {
  let contract, deployer, user, royaltyReceiver;
  const PRICE = ethers.parseEther("0.01");

  beforeEach(async () => {
    [deployer, user, royaltyReceiver] = await ethers.getSigners();
    const Contract = await ethers.getContractFactory("BetweenWorlds");
    contract = await Contract.deploy(
      royaltyReceiver.address,
      500,
      "ipfs://test/"
    );
    await contract.waitForDeployment();
  });

  it("should deploy with correct settings", async () => {
    expect(await contract.baseURI()).to.equal("ipfs://test/");
    expect(await contract.totalMinted()).to.equal(0);
    expect(await contract.supportsInterface("0x2a55205a")).to.be.true; // ERC2981
  });

  it("should mint an NFT with correct payment", async () => {
    await expect(contract.connect(user).mint({ value: PRICE }))
      .to.emit(contract, "NFTMinted")
      .withArgs(user.address, 1n);

    expect(await contract.totalMinted()).to.equal(1);
    expect(await contract.ownerOf(1)).to.equal(user.address);
    expect(await contract.tokenURI(1)).to.equal("ipfs://test/1.json");
  });

  it("should refund excess ETH sent", async () => {
    const overpay = ethers.parseEther("0.05");
    const before = await ethers.provider.getBalance(user.address);

    const tx = await contract.connect(user).mint({ value: overpay });
    const receipt = await tx.wait();
    const gasUsed = receipt.gasUsed * receipt.gasPrice;

    const after = await ethers.provider.getBalance(user.address);
    const spent = before - after;
    const expectedSpend = PRICE + gasUsed;

    expect(spent).to.be.closeTo(expectedSpend, ethers.parseEther("0.001"));
  });

  it("should not allow minting without enough ETH", async () => {
    await expect(
      contract.connect(user).mint({ value: ethers.parseEther("0.005") })
    ).to.be.revertedWithCustomError(contract, "InsufficientPayment");
  });

  it("should not allow minting beyond MAX_SUPPLY", async () => {
    for (let i = 0; i < 30; i++) {
      await contract.connect(user).mint({ value: PRICE });
    }

    await expect(
      contract.connect(user).mint({ value: PRICE })
    ).to.be.revertedWithCustomError(contract, "MaxSupplyReached");
  });

  it("should only allow owner to set baseURI", async () => {
    await expect(
      contract.connect(user).setBaseURI("ipfs://new/")
    ).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");

    await expect(contract.setBaseURI("ipfs://new/"))
      .to.emit(contract, "BaseURIChanged")
      .withArgs("ipfs://new/");

    expect(await contract.baseURI()).to.equal("ipfs://new/");
  });

  it("should allow owner to withdraw funds", async () => {
    await contract.connect(user).mint({ value: PRICE });

    const before = await ethers.provider.getBalance(deployer.address);
    const tx = await contract.withdraw();
    const receipt = await tx.wait();
    const gasUsed = receipt.gasUsed * receipt.gasPrice;
    const after = await ethers.provider.getBalance(deployer.address);

    const received = after - before + gasUsed;
    expect(received).to.be.closeTo(PRICE, ethers.parseEther("0.001"));
  });

  it("should return correct royalty info", async () => {
    const salePrice = ethers.parseEther("1");
    const [receiver, royalty] = await contract.royaltyInfo(1, salePrice);
    expect(receiver).to.equal(royaltyReceiver.address);
    expect(royalty).to.equal((salePrice * 500n) / 10000n);
  });

  it("should allow owner to update royalty info", async () => {
    await contract.setRoyaltyInfo(user.address, 1000); // 10%
    const [receiver, royalty] = await contract.royaltyInfo(
      1,
      ethers.parseEther("1")
    );
    expect(receiver).to.equal(user.address);
    expect(royalty).to.equal(ethers.parseEther("0.1"));
  });

  it("should freeze metadata permanently", async () => {
    await expect(contract.freezeMetadata()).to.emit(contract, "MetadataFrozen");

    await expect(
      contract.setBaseURI("ipfs://new/")
    ).to.be.revertedWithCustomError(contract, "MetadataAlreadyFrozen");
  });
});
